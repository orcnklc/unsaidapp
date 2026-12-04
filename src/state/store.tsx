import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, Block, Unsaid } from '../domain/types.ts';
import * as rules from '../domain/rules.ts';
import { repo } from '../data/repo';
import { clearAssets, removeUnused } from '../data/assets';

/** v3's `S`, split in two: the Unsaids (one row each) and the rest of the app state (one row). */
interface Store {
  ready: boolean;
  items: Unsaid[];
  app: AppState;
  /** the app's clock: real time plus the demo offset from Sen */
  now(): number;
  get(id: string): Unsaid | undefined;
  /** a new draft with the next place in your universe */
  createDraft(blocks: Block[], o?: Partial<Unsaid>): Unsaid;
  update(u: Unsaid): void;
  updateMany(list: Unsaid[]): void;
  remove(id: string): void;
  /** brings back one removed in the last few seconds ("Geri al"); false when it is too late */
  restore(id: string): boolean;
  setApp(fn: (a: AppState) => AppState): void;
  clearAll(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Unsaid[]>([]);
  const [app, setAppState] = useState<AppState>(rules.defaultApp);
  const [ready, setReady] = useState(false);
  const appRef = useRef(app);
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);

  useEffect(() => {
    void (async () => {
      const raw = await repo.all();
      const list = raw.map((r, i) => rules.upgradeUnsaid(r, i));
      // save back anything that was stored in an older shape
      list.forEach((u, i) => { if (JSON.stringify(u) !== JSON.stringify(raw[i])) void repo.put(u); });
      const storedApp = await repo.getApp();
      const a = rules.upgradeApp(storedApp);
      // never hand out a spiral slot that is already taken
      if (!storedApp || a.seq < list.length) { a.seq = Math.max(a.seq, list.length); if (!storedApp) a.onboarded = list.length > 0; void repo.putApp(a); }
      appRef.current = a; setItems(list); setAppState(a); setReady(true);
    })();
  }, []);

  const now = useCallback(() => Date.now() + (appRef.current.clockOffset || 0), []);
  const setApp = useCallback((fn: (a: AppState) => AppState) => {
    const next = fn(appRef.current); appRef.current = next; setAppState(next); void repo.putApp(next);
  }, []);
  const updateMany = useCallback((list: Unsaid[]) => {
    if (!list.length) return;
    const ids = new Set(list.map(u => u.id));
    setItems(prev => {
      const known = new Set(prev.map(x => x.id));
      return [...prev.map(x => list.find(u => u.id === x.id) ?? x), ...list.filter(u => !known.has(u.id))];
    });
    list.forEach(u => { if (ids.has(u.id)) void repo.put(u); });
  }, []);
  const update = useCallback((u: Unsaid) => updateMany([u]), [updateMany]);
  // a removed one waits here a few seconds so "Geri al" can bring it back whole (photos, voice, its place in the sky)
  const trash = useRef(new Map<string, { u: Unsaid; t: ReturnType<typeof setTimeout> }>());
  const sweep = useCallback(() => removeUnused(rules.usedAssets([...itemsRef.current, ...[...trash.current.values()].map(x => x.u)])), []);
  const remove = useCallback((id: string) => {
    const gone = itemsRef.current.find(x => x.id === id);
    setItems(prev => prev.filter(x => x.id !== id));
    void repo.remove(id);
    if (!gone) return;
    const finish = () => {
      trash.current.delete(id);
      // a deleted one that is up in the sky comes down with it
      if (gone.public?.sid && ['pending', 'published'].includes(gone.public.state)) setApp(a => ({ ...a, outbox: [...(a.outbox ?? []), { k: 'withdraw', sid: gone.public!.sid! }] }));
      sweep();
    };
    trash.current.set(id, { u: gone, t: setTimeout(finish, 8000) });
  }, [setApp, sweep]);
  const restore = useCallback((id: string) => {
    const x = trash.current.get(id); if (!x) return false;
    clearTimeout(x.t); trash.current.delete(id); update(x.u);
    return true;
  }, [update]);
  const createDraft = useCallback((blocks: Block[], o: Partial<Unsaid> = {}) => {
    const t = now();
    const { u, app: a } = rules.newUnsaid(appRef.current, t, o);
    const d = rules.withDraft(u, blocks, t);
    setApp(() => a); update(d);
    return d;
  }, [now, setApp, update]);
  const clearAll = useCallback(async () => {
    trash.current.forEach(x => clearTimeout(x.t)); trash.current.clear();
    await repo.clear(); clearAssets(); const a = rules.defaultApp(); appRef.current = a; setAppState(a); setItems([]);
  }, []);

  const value = useMemo<Store>(() => ({
    ready, items, app, now, get: id => items.find(x => x.id === id), createDraft, update, updateMany, remove, restore, setApp, clearAll,
  }), [ready, items, app, now, createDraft, update, updateMany, remove, restore, setApp, clearAll]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}
