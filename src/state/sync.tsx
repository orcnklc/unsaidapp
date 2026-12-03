// Keeps the phone and the server in step, quietly, whenever there is a connection:
// what you let go into the sky, what reached it, your lights and reports, and the sky itself.
// Everything still works offline; this only catches up.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import { LIVE } from '../config';
import { guessTheme, isRemoteId, setLiveMode, setRemote, type Thought } from '../domain/human.ts';
import type { PublicState, SkyOp, Unsaid } from '../domain/types.ts';
import { repo } from '../data/repo';
import { ensureSession, supabase } from '../net/supabase';
import { SkyRefused, fetchSky, myPosts, publishPost, sendEcho, sendOp, withdrawPost } from '../net/sky';
import { useStore } from './store';
import { installErrorReporting } from '../net/errors';
import { findCell } from '../net/near';

setLiveMode(LIVE);
if (LIVE) installErrorReporting();

type Sync = {
  /** changes whenever new stars arrived from the server */
  skyVersion: number;
  /** the server knows us (we are online and have an identity) */
  online: boolean;
  /** fetch the sky now (Gökyüzü calls this when you open it) */
  refreshSky(): Promise<void>;
  /** run a full catch-up now */
  kick(): void;
  /** a sky action: done at once when online, kept until then otherwise */
  queue(op: SkyOp): void;
};
const Ctx = createContext<Sync>({ skyVersion: 0, online: false, refreshSky: async () => {}, kick: () => {}, queue: () => {} });
export const useSync = () => useContext(Ctx);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { ready, items, app, setApp, updateMany, now, clearAll } = useStore();
  const [skyVersion, setSkyVersion] = useState(0);
  const [online, setOnline] = useState(false);
  const itemsRef = useRef(items);
  const appRef = useRef(app);
  useEffect(() => { itemsRef.current = items; appRef.current = app; }, [items, app]);
  const busy = useRef(false);

  /* the cached sky, so it is there before (or without) a connection */
  useEffect(() => {
    if (!LIVE) return;
    void repo.getKV('sky').then(v => { if (Array.isArray(v)) { setRemote(v as Thought[]); setSkyVersion(x => x + 1); } });
  }, []);

  /* once: a clean start for the real test. Everything on the phone before it was samples and tries. */
  const wiping = useRef(false);
  useEffect(() => {
    if (!LIVE || !ready || app.fresh || wiping.current) return;
    wiping.current = true;
    void clearAll().then(() => setApp(a => ({ ...a, fresh: 1, liveSince: now() }))).finally(() => { wiping.current = false; });
  }, [ready, app.fresh, clearAll, setApp, now]);

  /* once, right after the welcome: the rough area, so "Yakınımdakiler" just works */
  useEffect(() => {
    if (!LIVE || !ready || !app.fresh || !app.onboarded || app.locAsked) return;
    setApp(a => ({ ...a, locAsked: true }));
    void findCell(true).then(cell => { if (cell) setApp(a => ({ ...a, settings: { ...a.settings, near: true, cell } })); }).catch(() => {});
  }, [ready, app.fresh, app.onboarded, app.locAsked, setApp]);

  const refreshSky = useCallback(async () => {
    if (!LIVE) return;
    try {
      await ensureSession();
      const a = appRef.current;
      const r = await fetchSky(a.settings.near ? a.settings.cell ?? null : null, a.human.seen.filter(isRemoteId));
      setRemote(r.list);
      void repo.getKV('sky').then(old => {
        const keep = (Array.isArray(old) ? (old as Thought[]) : []).filter(t => !r.list.some(x => x.id === t.id)).slice(-200);
        void repo.putKV('sky', [...keep, ...r.list]);
      });
      // lights you left from this account (after a reinstall with Apple, say) come back
      const miss = Object.entries(r.lit).filter(([id]) => !a.human.lights[id]);
      if (miss.length) setApp(x => ({ ...x, human: { ...x.human, lights: { ...x.human.lights, ...Object.fromEntries(miss) } } }));
      setSkyVersion(x => x + 1); setOnline(true);
    } catch { setOnline(false); }
  }, [setApp]);

  const catchUp = useCallback(async () => {
    if (!LIVE || busy.current || !appRef.current.liveSince) return;
    busy.current = true;
    try {
      await ensureSession(); setOnline(true);
      // 1. actions waiting in the outbox, in order
      const ops = appRef.current.outbox ?? [];
      let done = 0;
      for (const op of ops) { try { await sendOp(op); done++; } catch { break; } }
      if (done) setApp(a => ({ ...a, outbox: (a.outbox ?? []).slice(done) }));

      const changed: Unsaid[] = [];
      const put = (u: Unsaid) => { const i = changed.findIndex(x => x.id === u.id); if (i >= 0) changed[i] = u; else changed.push(u); };
      const cur = (id: string) => changed.find(x => x.id === id) ?? itemsRef.current.find(x => x.id === id);
      const a = appRef.current;
      // 2. words you let go, and ones you took back
      for (const u of itemsRef.current) {
        const p = u.public; if (!p) continue;
        if (p.state === 'pending' && !p.sid) {
          try {
            const theme = p.theme ?? guessTheme(p.text);
            const sid = await publishPost(u.id, p.text, theme, a.settings.near ? a.settings.cell ?? null : null);
            put({ ...u, public: { ...p, theme, sid, synced: 'pending' } });
          } catch (e) {
            if (e instanceof SkyRefused && e.message === 'personal') put({ ...u, public: { ...p, state: 'rejected', synced: 'rejected' } });
          }
        } else if (p.state === 'withdrawn' && p.sid && p.synced !== 'withdrawn') {
          try { await withdrawPost(p.sid); put({ ...u, public: { ...p, synced: 'withdrawn' } }); } catch {}
        }
      }
      // 3. "Bende de" words that should reach the one you echoed
      for (const u of itemsRef.current) {
        const n = u.note; if (!n || n.sent) continue;
        if (isRemoteId(n.to)) { try { await sendEcho(n.to, n.text); } catch { continue; } }
        const c = cur(u.id)!; put({ ...c, note: { ...n, sent: true } });
      }
      // 4. what the server says about yours: gone up, refused, lights and words that arrived
      const mine = await myPosts();
      for (const m of mine) {
        const u = cur(m.local_id); const p = u?.public; if (!u || !p) continue;
        if (p.sid && p.sid !== m.id) continue;
        if (!p.sid && !['pending', 'published'].includes(m.status)) continue;
        const state: PublicState = m.status === 'published' ? 'published' : m.status === 'pending' ? 'pending' : m.status === 'withdrawn' ? 'withdrawn' : 'rejected';
        const next = {
          ...p, sid: m.id, synced: p.synced ?? state,
          state: p.state === 'withdrawn' ? 'withdrawn' : state,
          publishedAt: m.published_at ? Date.parse(m.published_at) : p.publishedAt,
          recv: { lights: m.lights ?? {}, echoes: (m.echoes ?? []).map(x => ({ text: x.text, at: Date.parse(x.at) })) },
        };
        if (JSON.stringify(next) !== JSON.stringify(p)) put({ ...u, public: next });
      }
      if (changed.length) updateMany(changed);
    } catch { setOnline(false); }
    finally { busy.current = false; }
  }, [setApp, updateMany]);

  const queue = useCallback((op: SkyOp) => {
    if (!LIVE) return;
    if ('id' in op && !isRemoteId(op.id)) return; // a sample: nothing to tell anyone
    setApp(a => ({ ...a, outbox: [...(a.outbox ?? []), op] }));
    setTimeout(() => void catchUp(), 50);
  }, [setApp, catchUp]);

  // catch up when the app opens, comes back, and every minute while it is open
  useEffect(() => {
    if (!LIVE || !ready) return;
    const first = setTimeout(() => { void catchUp(); void refreshSky(); }, 800);
    const t = setInterval(() => { if (RNAppState.currentState === 'active') void catchUp(); }, 60e3);
    const sub = RNAppState.addEventListener('change', s => { if (s === 'active') void catchUp(); });
    const auth = supabase.auth.onAuthStateChange(() => { setTimeout(() => void catchUp(), 100); });
    return () => { clearTimeout(first); clearInterval(t); sub.remove(); auth.data.subscription.unsubscribe(); };
  }, [ready, app.liveSince, catchUp, refreshSky]);

  // something new to send (a release, a withdrawal, a Bende de): do it soon, not in a minute
  const pendingKey = useMemo(() => items.map(u => `${u.id}:${u.public?.state ?? ''}:${u.public?.sid ? 1 : 0}:${u.public?.synced ?? ''}:${u.note && !u.note.sent ? 1 : 0}`).join('|'), [items]);
  useEffect(() => { if (!LIVE || !ready) return; const t = setTimeout(() => void catchUp(), 600); return () => clearTimeout(t); }, [pendingKey, ready, catchUp]);

  const value = useMemo<Sync>(() => ({ skyVersion, online, refreshSky, kick: () => void catchUp(), queue }), [skyVersion, online, refreshSky, catchUp, queue]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
