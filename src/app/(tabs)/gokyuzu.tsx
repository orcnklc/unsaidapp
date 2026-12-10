import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { ui, useUI } from '../../state/ui';
import {
  MINE, NEAR, REGIONS, REGION_NAME, insidePos, insideR, setRemote, timeRings, type Thought, REGION_C, SLOTS, THEME_LABEL, oneLine, fillSlots, findThought, glowOf, humanEnter, humanPool, myLight, pastPick, receiveNew, receivedLights, receivedNotes, slotPos, twinOf,
  thoughtById,
} from '../../domain/human.ts';
import { LIVE } from '../../config';
import { track } from '../../net/usage';
import { useSync } from '../../state/sync';
import { findCell } from '../../net/near';
import { fetchRegion } from '../../net/sky';
import { entryLabel, isSealed, sealReady, setPublicState, textOf } from '../../domain/rules.ts';
import { fmtD } from '../../domain/format.ts';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { feel } from '../../ui/feel';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Btn, IconBtn, Opt, T, tick } from '../../ui/kit';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { HumanMap, type HCam, type MapRef, type MineDot, type Placed } from '../../ui/human/HumanMap';
import { ThoughtCard } from '../../ui/human/ThoughtCard';
import { C } from '../../ui/theme';

/** Gökyüzü: other people's Unsaids as a sky of anonymous lights. No profiles, no numbers. */
export default function Gokyuzu() {
  const { items, app, setApp, update, now } = useStore();
  const { toast } = useFeedback();
  const fx = useFX();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { past, skyTo, letGo } = useUI();
  const map = useRef<MapRef>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [enter, setEnter] = useState<'up' | 'right'>('up');
  const [pick, setPick] = useState(false);
  const [arrived, setArrived] = useState<Set<string>>(new Set());
  const [pastRead, setPastRead] = useState<Set<string>>(new Set());
  const [region, setRegion] = useState<string | null>(null);
  const [pill, setPill] = useState(false);
  const [sheet, setSheet] = useState<null | 'intro' | 'release' | 'near' | { report: string }>(null);
  const nearOn = app.settings.near === true;
  const [streaks, setStreaks] = useState<{ k: number; x: number; y: number }[]>([]);
  const [start, setStart] = useState<HCam | null>(app.human.cam);
  const [mapKey, setMapKey] = useState(0);
  // your own stars: shown (and marked) or not shown at all on your screen; the one you just let go always shows
  const showMine = app.settings.markMine === true;
  const seeMine = (h: { mine?: boolean; eid?: string }) => !h.mine || showMine || (!!letGo && h.eid === letGo);
  // inside a cluster (Aile, Yeni…): all of its words; null out in the sky
  const [inside, setInside] = useState<null | { k: string; list: Thought[]; done: boolean; loading: boolean; failed?: boolean }>(null);
  const insideRef = useRef(inside);
  useEffect(() => { insideRef.current = inside; }, [inside]);
  const H0 = app.human;
  const { skyVersion, refreshSky, queue } = useSync();
  // the real sky: fetched when you come in, and now and then while you look
  useFocusEffect(useCallback(() => {
    if (!LIVE) return;
    track('sky_open');
    void refreshSky();
    const t = setInterval(() => void refreshSky(), 90e3);
    return () => clearInterval(t);
  }, [refreshSky]));

  /* ---------- entering: new arrivals, start where something new waits, the intro once ---------- */
  const latest = useRef(app.human);
  useEffect(() => { latest.current = app.human; }, [app.human]);
  useFocusEffect(useCallback(() => {
    if (past) return;
    const cur = latest.current; // always the newest state, never the one from the first visit
    const e = humanEnter(cur, now());
    setApp(a => ({ ...a, human: humanEnter(a.human, now()).H }));
    // inside a cluster the sky stays as it is: starting over from the middle would show an empty, emptied sky
    if ((e.fresh || !cur.cam) && !insideRef.current) { setStart(null); setMapKey(k => k + 1); }
    setPill(e.fresh);
    if (!cur.introSeen) { const t = setTimeout(() => setSheet('intro'), reduce ? 50 : 900); return () => clearTimeout(t); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [past]));
  useEffect(() => { if (!pill) return; const t = setTimeout(() => setPill(false), 5200); return () => clearTimeout(t); }, [pill]);

  /* ---------- your own universe: a cluster of this sky; out of it and back in ---------- */
  useFocusEffect(useCallback(() => {
    if (past || !ui.get().fromMine) return;
    ui.set({ fromMine: false });
    const t = setTimeout(() => map.current?.emerge(), 30);
    // the first time only: what that locked cluster is
    let h: ReturnType<typeof setTimeout> | undefined;
    if (!latest.current.introSeen) return () => clearTimeout(t);
    if (!app.mineHintSeen) {
      h = setTimeout(() => { toast('Kilitli küme senin evrenin. Yalnızca sen görürsün. Yakınlaştır ya da dokun, içine girersin.'); setApp(a => ({ ...a, mineHintSeen: true })); }, reduce ? 0 : 1300);
    }
    return () => { clearTimeout(t); if (h) clearTimeout(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [past]));
  const sealsReady = items.some(u => sealReady(u, now()));
  const mineDots: MineDot[] = useMemo(() => [...items].sort((a, b) => b.createdAt - a.createdAt).map(u => ({ id: u.id, hue: u.hue, sealed: isSealed(u), draft: u.state === 'draft' })), [items]);
  const diving = useRef(false);
  const toMine = useCallback(() => {
    if (diving.current) return;
    diving.current = true; feel('whoosh'); setReading(null); ui.set({ intoMine: true });
    map.current?.dive(MINE);
    setTimeout(() => { diving.current = false; router.navigate('/'); }, reduce ? 0 : 420);
  }, [reduce]);

  /* ---------- inside a cluster: all of its words, newest in the middle, older further out, loaded as you go ---------- */
  const loadMore = useCallback(async (k: string, before: number | null) => {
    setInside(s => (s && s.k === k ? { ...s, loading: true } : s));
    try {
      const r = await fetchRegion(k, k === NEAR ? app.settings.cell ?? null : null, before);
      setRemote(r.list);
      if (Object.keys(r.lit).length) setApp(a => ({ ...a, human: { ...a.human, lights: { ...r.lit, ...a.human.lights } } }));
      setInside(s => {
        if (!s || s.k !== k) return s;
        const have = new Set(s.list.map(t => t.id));
        return { ...s, list: [...s.list, ...r.list.filter(t => !have.has(t.id))], done: r.done, loading: false, failed: false };
      });
    } catch { setInside(s => (s && s.k === k ? { ...s, loading: false, failed: true } : s)); }
  }, [app.settings.cell, setApp]);
  const enterCluster = useCallback((k: string) => {
    if (past || insideRef.current) return;
    track('cluster_open');
    feel('whoosh'); setReading(null); setPick(false);
    const go = () => {
      // the demo sky has no server: its samples of that corner are the whole cluster
      const demo = LIVE ? [] : humanPool(app, items).filter(h => !h.mine && (k === 'yeni' || h.th === k));
      setInside({ k, list: demo, done: !LIVE, loading: LIVE });
      if (LIVE) void loadMore(k, null);
    };
    if (map.current) map.current.warp(k, 'in', go); else go();
  }, [past, loadMore, app, items]);
  const exit = useCallback(() => {
    const s = insideRef.current; if (!s) return;
    feel('whoosh'); setReading(null); setPick(false);
    if (map.current) map.current.warp(s.k, 'out', () => setInside(null)); else setInside(null);
  }, []);
  // further out than what has come so far: the next, older page
  const onCamInside = useCallback((c: HCam) => {
    const s = insideRef.current; if (!s || s.done || s.loading || !LIVE) return;
    const ctr = REGION_C[s.k], wx = (W / 2 - c.x) / c.z, wy = (H / 2 - c.y) / c.z;
    const reach = Math.hypot(wx - ctr.x, wy - ctr.y) + Math.hypot(W, H) / 2 / c.z;
    if (reach > insideR(Math.max(0, s.list.length - 1)) * 0.85) void loadMore(s.k, s.list[s.list.length - 1]?.at ?? null);
  }, [W, H, loadMore]);

  useEffect(() => {
    if (!region || region === MINE || inside || past || app.regionHintSeen || (region === NEAR && !nearOn)) return;
    const t = setTimeout(() => { toast('Daha da yakınlaş ve bırak: kümenin içine girersin. Ya da adına bir kez daha dokun.'); setApp(a => ({ ...a, regionHintSeen: true })); }, 1600);
    return () => clearTimeout(t);
  }, [region, inside, past, app.regionHintSeen, nearOn, toast, setApp]);

  // where you are in the sky, for the write button: words written here land here
  useEffect(() => { ui.set({ skyHere: inside?.k ?? region ?? null }); }, [inside, region]);

  /* ---------- stable slots ---------- */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filled = useMemo(() => fillSlots(H0, reading), [H0, reading, skyVersion]);
  useEffect(() => {
    if (past) return;
    if (JSON.stringify(filled.H.slots) !== JSON.stringify(H0.slots)) {
      setApp(a => ({ ...a, human: { ...a.human, slots: filled.H.slots } }));
    }
  }, [filled, H0.slots, setApp, past]);

  // stars that just drifted into an empty slot animate in (with the ones comets brought)
  const arrivedAll = useMemo(() => new Set([...arrived, ...filled.arrived]), [arrived, filled.arrived]);
  const pool = useMemo(() => humanPool(app, items), [app, items]);
  const placed: Placed[] = useMemo(() => {
    const out: Placed[] = [];
    if (past) {
      const pk = pastPick(past.key);
      for (const k of ['yeni', ...REGIONS.map(r => r[0])]) if (k !== NEAR || nearOn) (pk[k] || []).forEach((id, i) => { const h = thoughtById(id); if ((id === reading || !pastRead.has(id)) && h) out.push({ h, ...slotPos(k, i), region: k }); });
      return out;
    }
    if (inside) {
      // yours of this corner sit among the others by the time they went up
      const own = pool.filter(h => h.mine && seeMine(h) && (inside.k === 'yeni' || h.th === inside.k)).map(h => ({ ...h, at: items.find(e => e.id === h.eid)?.public?.publishedAt ?? items.find(e => e.id === h.eid)?.public?.at }));
      const hidden = new Set(app.human.hidden);
      const all = [...inside.list.filter(h => !hidden.has(h.id)), ...own].sort((x, y) => (y.at ?? 0) - (x.at ?? 0));
      all.forEach((h, i) => out.push({ h, ...insidePos(inside.k, i), region: inside.k }));
      return out;
    }
    for (const k of ['yeni', ...REGIONS.map(r => r[0])]) if (k !== NEAR || nearOn) (filled.H.slots[k] || []).forEach((id, i) => { const h = id ? thoughtById(id) : undefined; if (h) out.push({ h, ...slotPos(k, i), region: k }); });
    // yours sit in the corner you chose, in its first empty places near the middle (past the others only when it is full)
    const used: Record<string, number> = {};
    const spot = (k: string) => {
      const slots = filled.H.slots[k] || [];
      let n = used[k] ?? 0, i = 0;
      for (; i < SLOTS; i++) if (!slots[i] && n-- === 0) break;
      used[k] = (used[k] ?? 0) + 1;
      return i < SLOTS ? i : SLOTS + (used[k] - 1 - (SLOTS - slots.filter(Boolean).length));
    };
    pool.filter(h => h.mine && seeMine(h)).forEach((h, i) => {
      if (h.th && REGION_C[h.th]) { out.push({ h, ...slotPos(h.th, spot(h.th)), region: h.th }); return; }
      const a = ((30 + i * 70) * Math.PI) / 180; out.push({ h, x: Math.round(Math.cos(a) * 360), y: Math.round(Math.sin(a) * 360), region: 'mine' });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [past, pastRead, reading, filled.H.slots, pool, nearOn, skyVersion, inside, items, app.human.hidden, showMine, letGo]);
  const rings = useMemo(() => (inside ? timeRings(placed.map(p => p.h.at), now()) : []), [inside, placed, now]);
  const regions = useMemo(() => [['yeni', past ? past.label : 'Yeni'] as [string, string], ...REGIONS].map(([key, label]) => ({
    key, label, empty: !past && !(filled.H.slots[key] || []).some(Boolean) && (key !== NEAR || nearOn), locked: key === NEAR && !nearOn,
  })), [past, filled.H.slots, nearOn]);

  /* ---------- comets: now and then a new Unsaid is born in "Yeni gelenler" ---------- */
  const comet = useCallback(() => {
    if (past || reading || sheet || insideRef.current) return;
    const r = receiveNew(app.human, 1); const h = r.added[0]; if (!h) return;
    setApp(a => ({ ...a, human: { ...a.human, newIds: [...a.human.newIds, h.id] } }));
    feel('comet');
    setTimeout(() => {
      const i = fillSlots({ ...app.human, newIds: [...app.human.newIds, h.id] }, reading).H.slots.yeni.indexOf(h.id);
      if (i < 0) return;
      const sp = slotPos('yeni', i), s = map.current?.screenOf(sp.x, sp.y);
      if (s && s.x > 0 && s.x < W && s.y > insets.top + 90 && s.y < H - 150) { fx.burst('sparkle', s.x, s.y, { n: 26 }); setArrived(a => new Set([...a, h.id])); }
      else setPill(true);
    }, 60);
  }, [past, reading, sheet, app.human, setApp, fx, W, H, insets.top]);
  const shoot = useCallback((x?: number, y?: number) => {
    if (reduce) return;
    setStreaks(l => [...l, { k: Date.now() + Math.random(), x: x ?? W * (0.15 + Math.random() * 0.7), y: y ?? H * (0.15 + Math.random() * 0.35) }]);
  }, [reduce, W, H]);
  useFocusEffect(useCallback(() => {
    if (reduce) return;
    const a = setTimeout(comet, 3500), b = setTimeout(() => shoot(), 9000);
    const c = setInterval(comet, 22000), d = setInterval(() => shoot(), 26000);
    return () => { clearTimeout(a); clearTimeout(b); clearInterval(c); clearInterval(d); };
  }, [reduce, comet, shoot]));

  /* ---------- reading ---------- */
  const reader = reading ? findThought(reading, app, items) : undefined;
  const placedOf = (id: string) => placed.find(p => p.h.id === id);
  const markSeen = (id: string) => {
    if (past) { setPastRead(s => new Set([...s, id])); return; }
    if (id.startsWith('me_')) return;
    setApp(a => (a.human.seen.includes(id) ? a : { ...a, human: { ...a.human, seen: [...a.human.seen, id] } }));
  };
  const openThought = (p: Placed) => {
    if (!p.h.mine) track(app.human.seen.includes(p.h.id) ? 'thought_reread' : 'thought_read');
    setPick(false); setEnter('up'); setReading(p.h.id); markSeen(p.h.id); feel('pop');
    map.current?.focus(p.x, p.y);
  };
  const leaveFrom = (id: string | null) => {
    const p = id && placedOf(id); if (!p || p.h.mine) return;
    const s = map.current?.screenOf(p.x, p.y); if (s) shoot(s.x, s.y);
  };
  const close = () => { leaveFrom(reading); setReading(null); setPick(false); };
  // a tap beside the open card: if it lands on another star, that one opens straight away
  const tapAt = (sx: number, sy: number) => {
    let best: Placed | null = null, bd = 34;
    for (const p of placed) {
      if (p.h.id === reading) continue;
      const s = map.current?.screenOf(p.x, p.y); if (!s) continue;
      const d = Math.hypot(s.x - sx, s.y - sy); if (d < bd) { bd = d; best = p; }
    }
    if (!best) { close(); return; }
    leaveFrom(reading); setPick(false); setEnter('right'); openThought(best);
  };
  const next = () => {
    const cur = reading ? placedOf(reading) : undefined; const cx = cur?.x ?? 0, cy = cur?.y ?? 0;
    let best: Placed | null = null, bd = Infinity;
    for (const p of placed) {
      const id = p.h.id;
      if (id === reading || p.h.mine || (past ? pastRead.has(id) : app.human.seen.includes(id))) continue;
      const d = Math.hypot(p.x - cx, p.y - cy); if (d < bd) { bd = d; best = p; }
    }
    // live: when everything here is read, keep going through the read ones (the least recently read first)
    if (!best && LIVE && !past) {
      const order = app.human.seen;
      const rest = placed.filter(p => !p.h.mine && p.h.id !== reading);
      best = rest.sort((a, b) => order.indexOf(a.h.id) - order.indexOf(b.h.id))[0] ?? null;
      if (best) toast('Hepsini okudun. Baştan geziyorsun.');
    }
    if (!best) { close(); toast('Hepsini okudun'); return; }
    leaveFrom(reading); feel('whoosh');
    map.current?.focus(best.x, best.y);
    const nx = best.h.id;
    // seen and read land together: marking it seen first would empty its slot and the camera would arrive at a different star
    setTimeout(() => { setPick(false); setEnter('right'); setReading(nx); markSeen(nx); }, 300);
  };
  const light = (k: string) => {
    track('light');
    if (!reading) return;
    const first = !myLight(app, reading);
    queue({ k: 'light', id: reading, kind: k });
    setApp(a => ({ ...a, human: { ...a.human, lights: { ...a.human.lights, [reading]: k }, felt: a.human.felt.includes(reading) ? a.human.felt : [...a.human.felt, reading] } }));
    setPick(first && k === 'anliyorum');
    feel('light');
    const p = placedOf(reading); const s = p && map.current?.screenOf(p.x, p.y); if (s) fx.burst('sparkle', s.x, s.y, { n: 24 });
  };
  const unlight = () => {
    if (!reading) return;
    queue({ k: 'unlight', id: reading });
    setApp(a => { const lights = { ...a.human.lights }; delete lights[reading]; return { ...a, human: { ...a.human, lights, felt: a.human.felt.filter(x => x !== reading) } }; });
    setPick(false);
  };
  const random = () => {
    track('random_open');
    const fresh2 = placed.filter(p => !p.h.mine && !(past ? pastRead.has(p.h.id) : app.human.seen.includes(p.h.id)));
    // live: when everything here is read, read ones open again
    const pool2 = fresh2.length || !LIVE || past ? fresh2 : placed.filter(p => !p.h.mine && p.h.id !== reading);
    if (!pool2.length) { toast(LIVE && !placed.some(p => !p.h.mine) ? 'Henüz kimse bir şey bırakmadı. İlk sen bırakabilirsin.' : 'Okunmamış Unsaid kalmadı.'); return; }
    const p = pool2[Math.floor(Math.random() * pool2.length)];
    map.current?.focus(p.x, p.y); tick();
    setTimeout(() => openThought(p), reduce ? 0 : 520);
  };

  /* ---------- just let go: fly to its star and open it ---------- */
  const placedRef = useRef(placed);
  const openRef = useRef(openThought);
  useEffect(() => { placedRef.current = placed; openRef.current = openThought; });
  useEffect(() => {
    if (!skyTo || past) return;
    if (insideRef.current) setInside(null);
    // give the sky a moment to settle (it may have just been rebuilt on entering)
    const t = setTimeout(() => {
      ui.set({ skyTo: null });
      const p = placedRef.current.find(x => x.h.mine && x.h.eid === skyTo);
      if (!p) return;
      setArrived(a => new Set([...a, p.h.id]));
      map.current?.focus(p.x, p.y);
      setTimeout(() => {
        const s = map.current?.screenOf(p.x, p.y); if (s) fx.burst('sparkle', s.x, s.y, { n: 30 });
        openRef.current(p);
      }, reduce ? 0 : 650);
    }, reduce ? 50 : 700);
    return () => clearTimeout(t);
  }, [skyTo, past, fx, reduce]);

  const mineEntry = reader?.mine ? items.find(e => e.id === reader.eid) : undefined;
  const releasable = items.filter(e => e.state === 'kept' && textOf(e) && !(e.public && ['pending', 'published'].includes(e.public.state))).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <View style={{ flex: 1 }}>
      <HumanMap key={`${mapKey}-${past?.key ?? 'now'}`} ref={map} placed={placed} regions={regions} past={!!past} start={past ? null : start} reading={reading} arrived={arrivedAll}
        glow={h => (past ? 0 : glowOf(h, app, items, now()))} twin={h => !!twinOf(items, h.id)} read={h => LIVE && !past && !h.mine && h.id !== reading && app.human.seen.includes(h.id)}
        onOpen={openThought} onCam={c => { if (insideRef.current) { onCamInside(c); return; } if (!past) setApp(a => ({ ...a, human: { ...a.human, cam: c } })); }} onRegion={setRegion}
        mine={mineDots} onMine={toMine} inside={inside?.k ?? null} rings={rings} onEnter={enterCluster} onExit={exit} markMine={showMine} />
      {streaks.map(s => <Streak key={s.k} x={s.x} y={s.y} onDone={() => setStreaks(l => l.filter(z => z.k !== s.k))} />)}

      {/* top: title, three doors, the regions */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <LinearGradient pointerEvents="none" colors={['rgba(5,5,9,0.9)', 'rgba(5,5,9,0.9)', 'rgba(5,5,9,0)']} locations={[0, 0.58, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 130 }} />
        <View style={{ paddingTop: insets.top, minHeight: 56 + insets.top, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {past ? (
            <View>
              <T style={{ fontSize: 11.5, letterSpacing: 2.5, color: C.ink3, fontWeight: '600' }}>ZAMAN YOLCULUĞU</T>
              <T style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>{past.label}</T>
            </View>
          ) : (
            // the title says where you are: a region when you are in one, the whole sky when you pull back
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
              {inside && (
                <Pressable accessibilityRole="button" accessibilityLabel="Kümeden çık, gökyüzüne dön" onPress={() => { tick(); exit(); }} hitSlop={8}
                  style={({ pressed }) => ({ width: 36, height: 44, marginLeft: -6, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                  <Icon name="back" size={20} />
                </Pressable>
              )}
              <Animated.View key={inside ? 'in-' + inside.k : region ?? 'sky'} entering={FadeIn.duration(250)} style={{ flexShrink: 1 }}>
                <T accessibilityRole="header" numberOfLines={1} style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>{(inside && REGION_NAME[inside.k]) || (region && REGION_NAME[region]) || 'Gökyüzü'}</T>
              </Animated.View>
            </View>
          )}
          {past ? (
            <Pressable accessibilityRole="button" onPress={() => { feel('whoosh'); ui.set({ past: null }); }} style={{ minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="arrow" size={16} /><T style={{ fontSize: 15, fontWeight: '600' }}>Şimdi</T>
            </Pressable>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {!LIVE && <IconBtn name="history" label="Zaman yolculuğu" onPress={() => router.push('/travel')} />}
              <IconBtn name={showMine ? 'eye' : 'eyeoff'} label={showMine ? 'Kendi yıldızlarımı gösterme' : 'Kendi yıldızlarımı göster'}
                onPress={() => {
                  tick(); const on = !showMine; ui.set({ letGo: null });
                  setApp(a => ({ ...a, settings: { ...a.settings, markMine: on } }));
                  toast(on ? 'Kendi yıldızların gökyüzünde görünüyor.' : 'Kendi yıldızların senin ekranında gizlendi. Başkaları görmeye devam ediyor.');
                }} />
              <IconBtn name="sun" label="İzlerin" onPress={() => router.push('/felt')} />
              <IconBtn name="shield" label="Gökyüzü nasıl çalışır" onPress={() => setSheet('intro')} />
            </View>
          )}
        </View>
        {!past && !inside && <Themes current={region} nearOn={nearOn} mineDot={sealsReady} onPick={k => {
          tick();
          if (k === NEAR && !nearOn) setSheet('near');
          // a second tap on the corner you are already in takes you inside it
          else if (k === region) { if (k === MINE) toMine(); else enterCluster(k); }
          else map.current?.fly(k);
        }} />}
        {inside && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, minHeight: 38, justifyContent: 'center' }}>
            <T style={{ fontSize: 13, color: C.ink3 }}>{inside.list.length || placed.length ? 'Ortada en yeniler, dışarı doğru daha eskiler.' : inside.loading ? 'Açılıyor…' : inside.failed ? 'Bağlantı yok gibi. Biraz sonra tekrar dene.' : 'Bu küme daha yeni doluyor.'}</T>
          </View>
        )}
      </View>

      {pill && !past && (
        <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(300)} style={{ position: 'absolute', top: insets.top + 128, alignSelf: 'center', zIndex: 7 }}>
          <Pressable accessibilityRole="button" onPress={() => { tick(); setPill(false); map.current?.fly('yeni'); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(16,16,24,0.85)', borderWidth: 1, borderColor: C.hair }}>
            <Icon name="sun" size={14} /><T style={{ fontSize: 12, fontWeight: '600' }}>Yeni</T>
          </Pressable>
        </Animated.View>
      )}

      {/* while a card is open, the map's own controls step out of the way (they showed through the card) */}
      <View pointerEvents={reader ? 'none' : 'auto'} style={{ opacity: reader ? 0 : 1, position: 'absolute', zIndex: 10, right: 14, bottom: 160, borderRadius: 14, backgroundColor: C.glass, borderWidth: 1, borderColor: C.hair, overflow: 'hidden' }}>
        {([['in', 'plus', 'Yakınlaştır'], ['out', 'minus', 'Uzaklaştır'], ['fit', 'fit', 'Bütün haritayı gör']] as const).map(([d, ic, label], i) => (
          <Pressable key={d} accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); if (d === 'fit' && inside) exit(); else map.current?.zoom(d); }}
            style={({ pressed }) => ({ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: C.hair, backgroundColor: pressed ? C.fill1 : 'transparent' })}>
            <Icon name={ic} size={18} />
          </Pressable>
        ))}
      </View>

      {LIVE && !past && !reader && !inside && !placed.some(p => !p.h.mine) && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 32, right: 32, bottom: 160 + Math.max(0, insets.bottom - 14), alignItems: 'center', zIndex: 5 }}>
          <T style={{ fontSize: 14, lineHeight: 20, color: C.ink2, textAlign: 'center' }}>Gökyüzü daha yeni. Biri bir şey bıraktığında burada bir yıldız yanar.</T>
        </View>
      )}
      <View pointerEvents={reader ? 'none' : 'box-none'} style={{ opacity: reader ? 0 : 1, position: 'absolute', left: 16, right: 16, bottom: 90 + Math.max(0, insets.bottom - 14), flexDirection: 'row', gap: 10, zIndex: 6 }}>
        <Btn title="Rastgele aç" icon="echo" onPress={random} style={{ flex: 1, height: 50, paddingHorizontal: 12, borderWidth: 1, borderColor: 'transparent' }} />
        {past
          ? <Btn title="Başka zaman" icon="history" kind="secondary" onPress={() => router.push('/travel')} style={{ flex: 1, height: 50, paddingHorizontal: 12, borderWidth: 1, borderColor: C.hair, backgroundColor: 'rgba(16,16,24,0.85)' }} />
          : <Btn title="Gökyüzüne bırak" icon="up" kind="secondary" onPress={() => setSheet('release')} style={{ flex: 1, height: 50, paddingHorizontal: 12, borderWidth: 1, borderColor: C.hair, backgroundColor: 'rgba(16,16,24,0.85)' }} />}
      </View>

      {reader && (
        <ThoughtCard key={reader.id} h={reader} enter={enter} lit={myLight(app, reader.id)} pickOpen={pick} twinId={twinOf(items, reader.id)?.id ?? null}
          glow={past ? 0 : glowOf(reader, app, items, now())} sealedMine={!!mineEntry && isSealed(mineEntry)}
          received={reader.mine ? receivedLights(mineEntry, now()) : []} notes={mineEntry ? receivedNotes(mineEntry, app, now()) : []}
          canNext={!reader.mine}
          onClose={close} onTapAt={tapAt} onNext={next} onLight={light} onTogglePick={() => { tick(); setPick(o => !o); }} onUnlight={unlight}
          onEcho={() => { feel('pop'); const id = reader.id; setReading(null); setTimeout(() => router.push({ pathname: '/write/[id]', params: { id: 'new', mode: 'echo', h: id } }), reduce ? 0 : 300); }}
          onOpenTwin={() => { const t = twinOf(items, reader.id); if (t) router.push({ pathname: '/unsaid/[id]', params: { id: t.id } }); }}
          onReport={() => setSheet({ report: reader.id })}
          onOpenMine={() => { if (reader.eid) router.push({ pathname: '/unsaid/[id]', params: { id: reader.eid } }); }}
          onWithdraw={() => { if (mineEntry) { update(setPublicState(mineEntry, 'withdrawn', now())); setReading(null); toast('Geri çekildi.'); } }}
          onHideNote={nid => { setApp(a => ({ ...a, hiddenNotes: [...a.hiddenNotes, nid] })); toast('Gizlendi.'); }} />
      )}

      {sheet === 'intro' && (
        <Sheet onClose={() => { setApp(a => ({ ...a, human: { ...a.human, introSeen: true } })); setSheet(null); }} label="Gökyüzü tanıtımı">
          <SheetHead title="Gökyüzü" onClose={() => { setApp(a => ({ ...a, human: { ...a.human, introSeen: true } })); setSheet(null); }} />
          <View style={{ gap: 16, marginBottom: 18 }}>
            {LIVE ? (
              <>
                <Feat icon="user" title="Profil yok" sub="Kimin yazdığını kimse görmez, biz de göstermeyiz." />
                <Feat icon="sun" title="Sayı yok" sub="Işıklar saat başı toplu gelir, kaç kişi olduğu yazmaz." />
                <Feat icon="flag" title="Güvenlik" sub="Kişisel bilgiler gizlenir, bildirilen yazılar kalkar." />
                <Feat icon="info" title="Yeni bir gökyüzü" sub="Burada sadece gerçek insanların bıraktıkları var. İlk yıldızlardan biri sen olabilirsin." />
              </>
            ) : <><Feat icon="user" title="Profil yok" /><Feat icon="sun" title="Sayı yok" /><Feat icon="flag" title="Güvenlik" /><Feat icon="info" title="Demo" /></>}
          </View>
          <Btn title="Anladım" onPress={() => { setApp(a => ({ ...a, human: { ...a.human, introSeen: true } })); setSheet(null); }} />
        </Sheet>
      )}
      {sheet === 'near' && (
        <Sheet onClose={() => setSheet(null)} label="Yakınımdakiler">
          <SheetHead title="Yakınımdakiler" sub="Etrafındaki insanların bıraktıkları." onClose={() => setSheet(null)} />
          <View style={{ gap: 16, marginBottom: 18 }}>
            <Feat icon="pin" title="Kabaca, şehrin kadar" sub="Kesin konumun hiçbir yere gitmez." />
            <Feat icon="user" title="Yine profil yok" sub="Kim olduğu değil, sadece yakında olduğu." />
            {LIVE ? <Feat icon="up" title="Seninkiler de buraya düşer" sub="Açıkken bıraktıkların, yakınındakilerin gökyüzünde de görünür." />
              : <Feat icon="clock" title="Gecikmeli gelir" sub="Yazılar birkaç saat sonra, karışık sırayla düşer." />}
            {!LIVE && <Feat icon="info" title="Demo" sub="Şimdilik örnek yazılar; konum istenmez." />}
          </View>
          <View style={{ gap: 10 }}>
            <Btn title="Aç" icon="pin" onPress={async () => {
              const cell = LIVE ? await findCell(true) : null;
              if (LIVE && !cell) { setSheet(null); toast('Konum izni olmadan açılamıyor. Ayarlar’dan izin verebilirsin.'); return; }
              setApp(a => ({ ...a, settings: { ...a.settings, near: true, cell } })); setSheet(null); feel('success');
              setTimeout(() => { void refreshSky(); map.current?.fly(NEAR); }, 250);
            }} />
            <Btn title="Şimdi değil" kind="secondary" onPress={() => setSheet(null)} />
          </View>
        </Sheet>
      )}
      {sheet === 'release' && (
        <Sheet onClose={() => setSheet(null)} label="Hangisini bırakacaksın?">
          <SheetHead title="Hangisini bırakacaksın?" sub="Yalnızca yazısı gider. En yenisi üstte." onClose={() => setSheet(null)} />
          {releasable.length ? (
            <View style={{ gap: 8 }}>
              <Pressable accessibilityRole="button" onPress={() => { tick(); setSheet(null); setTimeout(() => router.push({ pathname: '/compose', params: { sky: '1', th: ui.get().skyHere ?? '' } }), 200); }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: C.hair, backgroundColor: pressed ? C.fill1 : 'transparent' })}>
                <Icon name="pen" size={16} color={C.ink2} />
                <T style={{ fontSize: 16, fontWeight: '500', color: C.ink2 }}>Yeni bir şey yaz</T>
              </Pressable>
              {releasable.map(e => (
                <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={entryLabel(e)} onPress={() => { tick(); setSheet(null); router.push({ pathname: '/public/[id]', params: { id: e.id } }); }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, backgroundColor: pressed ? C.fill2 : C.fill1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <T numberOfLines={2} style={{ fontSize: 16, lineHeight: 21, fontWeight: '500' }}>{oneLine(textOf(e))}</T>
                    <T style={{ fontSize: 13, color: C.ink3 }}>{fmtD(e.createdAt)}</T>
                  </View>
                  <Icon name="chev" size={14} color={C.ink3} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={{ gap: 14, paddingTop: 4 }}>
              <T style={{ color: C.ink2, fontSize: 15, lineHeight: 21 }}>Bırakılacak bir Unsaid’in yok. Şimdi yaz, bulunduğun kümeye düşsün.</T>
              <Btn title="Yeni bir şey yaz" icon="pen" onPress={() => { setSheet(null); setTimeout(() => router.push({ pathname: '/compose', params: { sky: '1', th: ui.get().skyHere ?? '' } }), 200); }} />
            </View>
          )}
        </Sheet>
      )}
      {sheet && typeof sheet === 'object' && (
        <Sheet onClose={() => setSheet(null)} label="Bildir">
          <SheetHead title="Bildir" onClose={() => setSheet(null)} />
          {([['flag', 'Zarar verici ya da tehlikeli', 'zarar'], ['flag', 'Taciz ya da nefret içeriyor', 'taciz'], ['shield', 'Kişisel bilgi içeriyor', 'kisisel'], ['flag', 'Spam ya da reklam', 'spam'], ['user', 'Bu kişinin yazılarını bir daha gösterme', 'block'], ['eyeoff', 'Sadece gizle', 'hide']] as [IconName, string, string][]).map(([ic, t, why], i, all) => (
            <Opt key={t} icon={ic} title={t} last={i === all.length - 1} onPress={() => {
              const id = sheet.report; setReading(null); setSheet(null);
              setApp(a => ({ ...a, human: { ...a.human, hidden: [...a.human.hidden, id] } }));
              if (why === 'hide') queue({ k: 'hide', id });
              else queue({ k: 'report', id, reason: why === 'block' ? 'diger' : why as 'zarar' | 'taciz' | 'kisisel' | 'spam', block: why === 'block' });
              toast(why === 'hide' ? 'Gizlendi. Bunu bir daha görmeyeceksin.' : why === 'block' ? 'Bu kişinin yazılarını artık görmeyeceksin.' : LIVE ? 'Bildirildi. Bunu bir daha görmeyeceksin.' : 'Bildirildi (demo). Bunu bir daha görmeyeceksin.');
            }} />
          ))}
        </Sheet>
      )}
    </View>
  );
}

function Feat({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} /></View>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 18, fontWeight: '600', letterSpacing: -0.27 }}>{title}</T>
        {!!sub && <T style={{ fontSize: 14, color: C.ink2, marginTop: 2 }}>{sub}</T>}
      </View>
    </View>
  );
}

/** Yeni + the six regions; the one you are in is lit */
function Themes({ current, nearOn, mineDot, onPick }: { current: string | null; nearOn: boolean; mineDot: boolean; onPick(k: string): void }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const xs = useRef<Record<string, number>>({});
  useEffect(() => { if (current && xs.current[current] !== undefined) ref.current?.scrollTo({ x: Math.max(0, xs.current[current] - 120), animated: true }); }, [current]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 6 }} accessibilityLabel="Bölgeler">
      {[[MINE, 'Senin'] as [string, string], ['yeni', 'Yeni'] as [string, string], ...REGIONS.map(([k]) => [k, THEME_LABEL[k]] as [string, string])].map(([k, l]) => {
        const on = current === k;
        return (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onLayout={e => { xs.current[k] = e.nativeEvent.layout.x; }} onPress={() => onPick(k)}
            style={{ minHeight: 32, paddingHorizontal: 14, borderRadius: 9, justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.14)' : C.fill1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {k === NEAR && <Icon name={nearOn ? 'pin' : 'lock'} size={12} color={on ? '#fff' : C.ink2} />}
              {k === MINE && <Icon name="lock" size={12} color={on ? '#fff' : C.ink2} />}
              {/* a seal is ready to open: the dot sits on your own cluster, not on the whole sky */}
              {k === MINE && mineDot && <View accessibilityLabel="Açılmaya hazır mühür var" style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.accent, marginLeft: 1 }} />}
              <T style={{ fontSize: 13, fontWeight: '500', color: on ? '#fff' : C.ink2 }}>{l}</T>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** something leaving: a read Unsaid goes as a shooting star */
function Streak({ x, y, onDone }: { x: number; y: number; onDone(): void }) {
  const p = useSharedValue(0);
  const [ang] = useState(() => { const a = 18 + Math.random() * 22; return Math.random() < 0.5 ? a : 180 - a; });
  const [len] = useState(() => 140 + Math.random() * 120);
  useEffect(() => { p.set(withTiming(1, { duration: 1200 })); const t = setTimeout(onDone, 1300); return () => clearTimeout(t); }, [p, onDone]);
  const st = useAnimatedStyle(() => {
    const k = p.get(); const grow = Math.min(1, k / 0.35), fly = Math.max(0, (k - 0.35) / 0.65);
    return { opacity: 1 - fly, transform: [{ rotate: `${ang}deg` }, { translateX: fly * 260 }, { scaleX: k < 0.35 ? grow : 1 - 0.8 * fly }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y - 0.8, width: len, height: 1.6, transformOrigin: 'left', zIndex: 4 }, st]}>
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']} locations={[0, 0.3, 1]} style={{ flex: 1, borderRadius: 2 }} />
    </Animated.View>
  );
}
