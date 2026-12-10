import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, runOnJS, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GLOW, MINE, REGIONS, REGION_C, REGION_HUE, REGION_NAME, thoughtHue, type Thought } from '../../domain/human.ts';
import { hash } from '../../domain/rules.ts';
import { Icon } from '../Icon';
import { T } from '../kit';
import { CAM, EASE, SPRING } from '../motion';
import { Pearl } from '../Pearl';
import { useSky } from '../sky/SkyContext';
import { C, HUES } from '../theme';
import { feel } from '../feel';

export const HZMIN = 0.16, HZMAX = 1.8;
export type HCam = { x: number; y: number; z: number };
export type Placed = { h: Thought; x: number; y: number; region: string };
export type MapRef = {
  fly(region: string): void;
  zoom(d: 'in' | 'out' | 'fit'): void;
  focus(x: number, y: number): void;
  /** where a thought sits on screen right now (for effects) */
  screenOf(x: number, y: number): { x: number; y: number };
  /** coming out of your own universe: start close on its cluster and pull back */
  emerge(): void;
  /** going into a cluster (yours, or one of the sky's): dive towards it */
  dive(k: string): void;
  /** once inside a cluster: pull back a little so it opens around you */
  open(k: string): void;
  /** going in or out of a cluster as one move: the view flies on and fades, swaps (mid), then settles and comes back */
  warp(k: string, dir: 'in' | 'out', mid: () => void): void;
};
/** inside a cluster there is more to look at closely, so you can go deeper */
const INSIDE_ZMAX = 4;
/** what your own cluster shows: one small pearl per Unsaid, nothing else */
export type MineDot = { id: string; hue: number; sealed: boolean; draft: boolean };

/** zoom tiers: far away only the heart of each region, closer all of it, closest the words themselves */
const TIER_Z = [0.25, 0.4];
const TIER_CAP = [4, 9, Infinity];
const tierOf = (z: number) => { 'worklet'; return z < TIER_Z[0] ? 0 : z < TIER_Z[1] ? 1 : 2; };
/** pinch this deep into a cluster and let go: you are inside. Pull back this far from inside: you are out. */
const ENTER_Z = 1, EXIT_Z = 0.3;

type Props = {
  placed: Placed[];
  regions: { key: string; label: string; empty: boolean; locked?: boolean }[];
  past: boolean;
  start: HCam | null;
  reading: string | null;
  arrived: Set<string>;
  glow(h: Thought): number;
  twin(h: Thought): boolean;
  /** read already: it stays, but dim */
  read?(h: Thought): boolean;
  onOpen(p: Placed): void;
  onCam(c: HCam): void;
  onRegion(r: string | null): void;
  mine: MineDot[];
  /** step into your own universe */
  onMine(): void;
  /** the cluster you are inside, if any: the rest of the sky steps away */
  inside: string | null;
  rings: { r: number; label: string }[];
  onEnter(k: string): void;
  onExit(): void;
  /** your own stars stand out (bigger, a ring, "Senin"); off, they blend in with everyone's */
  markMine: boolean;
};

/** v3's sky map: six regions around "Yeni gelenler", each a soft nebula with its anonymous stars. */
export const HumanMap = forwardRef<MapRef, Props>(function HumanMap({ placed, regions, past, start, reading, arrived, glow, twin, read, onOpen, onCam, onRegion, mine, onMine, inside, rings, onEnter, onExit, markMine }, ref) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const sky = useSky();
  const HT = insets.top + 122, HB = 160;
  const regionZ = useCallback(() => Math.min(0.9, Math.max(0.36, Math.min(W, H - HT - HB) / 820)), [W, H, HT]);
  const focusCam = useCallback((x: number, y: number, z: number): HCam => ({ z, x: W / 2 - x * z, y: HT + (H - HT - HB) / 2 - y * z }), [W, H, HT]);
  const init = start ?? focusCam(0, 0, regionZ());
  const x = useSharedValue(init.x), y = useSharedValue(init.y), z = useSharedValue(init.z);
  const veil = useSharedValue(1);
  const zmax = inside ? INSIDE_ZMAX : HZMAX;
  const warpT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (warpT.current) clearTimeout(warpT.current); }, []);

  const save = useCallback(() => onCam({ x: x.get(), y: y.get(), z: z.get() }), [onCam, x, y, z]);
  const animateTo = useCallback((c: HCam) => {
    const t = { duration: reduce ? 0 : 600, easing: CAM };
    x.set(withTiming(c.x, t)); y.set(withTiming(c.y, t)); z.set(withTiming(c.z, t)); onCam(c);
  }, [reduce, x, y, z, onCam]);
  useImperativeHandle(ref, () => ({
    fly: r => { const c = REGION_C[r]; if (c) animateTo(focusCam(c.x, c.y, regionZ())); },
    zoom: d => {
      if (d === 'fit') { animateTo(focusCam(0, 0, Math.min(1, Math.max(HZMIN, Math.min(W, H - HT - HB) / 3100)))); return; }
      const f = d === 'in' ? 1.4 : 1 / 1.4, cz = z.get(), nz = Math.min(zmax, Math.max(HZMIN, cz * f)), px = W / 2, py = H / 2;
      const wx = (px - x.get()) / cz, wy = (py - y.get()) / cz; animateTo({ z: nz, x: px - wx * nz, y: py - wy * nz });
    },
    // the read star lands in the middle of the open sky between the header and the card
    focus: (fx, fy) => { const zz = Math.max(z.get(), 0.75); animateTo({ z: zz, x: W / 2 - fx * zz, y: (HT + H * 0.5) / 2 - fy * zz }); },
    screenOf: (wx, wy) => ({ x: x.get() + wx * z.get(), y: y.get() + wy * z.get() }),
    emerge: () => {
      const c = REGION_C[MINE], near = focusCam(c.x, c.y, 1.5);
      x.set(near.x); y.set(near.y); z.set(near.z);
      const to = focusCam(c.x * 0.55, c.y * 0.55, Math.max(HZMIN, regionZ() * 0.62)), t = { duration: reduce ? 0 : 1100, easing: CAM };
      x.set(withTiming(to.x, t)); y.set(withTiming(to.y, t)); z.set(withTiming(to.z, t)); onCam(to);
    },
    dive: k => { const c = REGION_C[k]; if (c) animateTo(focusCam(c.x, c.y, 1.6)); },
    open: k => {
      const c = REGION_C[k]; if (!c) return;
      const to = focusCam(c.x, c.y, 0.7), t = { duration: reduce ? 0 : 900, easing: CAM };
      x.set(withTiming(to.x, t)); y.set(withTiming(to.y, t)); z.set(withTiming(to.z, t)); onCam(to);
    },
    warp: (k, dir, mid) => {
      const c = REGION_C[k]; if (!c) { mid(); return; }
      if (warpT.current) clearTimeout(warpT.current);
      const cz = z.get();
      // the far end of the move: going in, on through the cluster; going out, further back from where you are
      const go: HCam = dir === 'in'
        ? focusCam(c.x, c.y, Math.min(zmax, Math.max(cz * 1.7, 2.2)))
        : (() => { const nz = Math.max(HZMIN, cz * 0.6), wx = (W / 2 - x.get()) / cz, wy = (H / 2 - y.get()) / cz; return { z: nz, x: W / 2 - wx * nz, y: H / 2 - wy * nz }; })();
      const land = dir === 'in' ? focusCam(c.x, c.y, 0.7) : focusCam(c.x, c.y, Math.max(HZMIN, Math.min(regionZ() * 0.8, go.z)));
      if (reduce) { mid(); x.set(land.x); y.set(land.y); z.set(land.z); onCam(land); return; }
      const t1 = { duration: 480, easing: Easing.in(Easing.cubic) };
      x.set(withTiming(go.x, t1)); y.set(withTiming(go.y, t1)); z.set(withTiming(go.z, t1));
      veil.set(withTiming(0, { duration: 420, easing: Easing.in(Easing.quad) }));
      warpT.current = setTimeout(() => {
        mid();
        // one frame for the new stars to be laid out, then settle and come back into view
        requestAnimationFrame(() => {
          const t2 = { duration: 1050, easing: CAM };
          x.set(withTiming(land.x, t2)); y.set(withTiming(land.y, t2)); z.set(withTiming(land.z, t2));
          veil.set(withDelay(60, withTiming(1, { duration: 700, easing: EASE })));
          onCam(land);
        });
      }, 480);
    },
  }), [animateTo, focusCam, regionZ, W, H, HT, x, y, z, veil, zmax, reduce, onCam]);

  /* deep dive: the closer you look, the more there is */
  const [tier, setTier] = useState(() => tierOf(init.z));
  useAnimatedReaction(() => tierOf(z.get()), (t, prev) => { if (t !== prev) runOnJS(setTier)(t); });
  const rank = useMemo(() => {
    const per: Record<string, number> = {}, out = new Map<string, number>();
    for (const p of placed) { if (p.h.mine) continue; const k = p.region; out.set(p.h.id + k, per[k] ?? 0); per[k] = (per[k] ?? 0) + 1; }
    return out;
  }, [placed]);

  // the sky behind follows: a warm galaxy for a past month, the human galaxy otherwise
  useAnimatedReaction(() => [x.get(), y.get(), z.get()] as const, ([cx, cy, cz]) => {
    sky.cam.set({ x: cx * 0.4, y: cy * 0.4, z: cz });
    sky.galaxy.set({ kind: past ? 'past' : 'human', x: cx, y: cy, z: cz, a: 1 });
  }, [past]);

  /* where am I? entering a region tints the sky and says its name once */
  const [reg, setReg] = useState<string | null>(null);
  const regRef = useRef<string | null>(null);
  const sense = useCallback((cx: number, cy: number, cz: number) => {
    const wx = (W / 2 - cx) / cz, wy = (HT + (H - HT - HB) / 2 - cy) / cz;
    let best: string | null = null, bd = Infinity;
    for (const k in REGION_C) { const c = REGION_C[k], d = Math.hypot(c.x - wx, c.y - wy); if (d < bd) { bd = d; best = k; } }
    const cur = regRef.current, far = cz < 0.3;
    let next = cur;
    if (cur && (far || Math.hypot(REGION_C[cur].x - wx, REGION_C[cur].y - wy) > 520)) next = null;
    if (!far && bd < 360) next = best;
    if (next === cur) return;
    regRef.current = next; setReg(next); onRegion(next);
    if (next) feel('tick');
  }, [W, H, HT, onRegion]);
  useAnimatedReaction(() => [x.get(), y.get(), z.get()] as const, ([cx, cy, cz], prev) => {
    if (!prev || Math.abs(cx - prev[0]) + Math.abs(cy - prev[1]) > 2 || Math.abs(cz - prev[2]) > 0.01) runOnJS(sense)(cx, cy, cz);
  });
  useEffect(() => { sense(x.get(), y.get(), z.get()); }, [sense, x, y, z]);

  // the clusters a pinch can take you into: yours, Yeni, and every region that is not locked
  const enterable = useMemo(() => [MINE, ...regions.filter(r => !r.locked).map(r => r.key)], [regions]);

  /* gestures: drag to travel, pinch to zoom */
  const pan = usePanGesture({
    minDistance: 7,
    onUpdate: e => { 'worklet'; x.set(x.get() + e.changeX); y.set(y.get() + e.changeY); },
    onDeactivate: () => { 'worklet'; runOnJS(save)(); },
  });
  const pinch = usePinchGesture({
    onUpdate: e => {
      'worklet';
      const sc = e.scaleChange > 0 ? e.scaleChange : 1;
      const cz = z.get(), nz = Math.min(zmax, Math.max(HZMIN, cz * sc)), f = nz / cz;
      x.set(e.focalX - (e.focalX - x.get()) * f); y.set(e.focalY - (e.focalY - y.get()) * f); z.set(nz);
    },
    onDeactivate: () => {
      'worklet';
      runOnJS(save)();
      if (past) return;
      const cz = z.get();
      // inside a cluster: pulling far back takes you out into the sky again
      if (inside) { if (cz < EXIT_Z) runOnJS(onExit)(); return; }
      // pinching deep into a cluster and letting go there takes you in (yours: into your universe)
      if (cz < ENTER_Z) return;
      const wx = (W / 2 - x.get()) / cz, wy = (HT + (H - HT - HB) / 2 - y.get()) / cz;
      for (const k of enterable) {
        const c = REGION_C[k];
        if (Math.hypot(wx - c.x, wy - c.y) < 330) { if (k === MINE) runOnJS(onMine)(); else runOnJS(onEnter)(k); return; }
      }
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);
  const world = useAnimatedStyle(() => ({ opacity: veil.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: z.get() }] }));
  const veiled = useAnimatedStyle(() => ({ opacity: veil.get() }));

  const all = useMemo(() => [['yeni', ''], ...REGIONS], []);
  const out = !!inside;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Tint region={reg} />
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} accessibilityLabel="Gökyüzü haritası. Sürükleyerek gez, iki parmakla yakınlaştır.">
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, transformOrigin: 'left top' }, world]}>
            {all.map(([k]) => (!out ? <Nebula key={k} k={k} on={reg === k} /> : k === inside ? <InsideNebula key={k} c={REGION_C[k]} a={HUES[REGION_HUE[k]].a} k={k} /> : null))}
            {!past && !out && <MineCluster dots={mine} onPress={onMine} />}
            {inside && rings.map(r => <RingLine key={r.label} c={REGION_C[inside]} r={r.r} />)}
            {placed.map(p => {
              const key = p.h.id + p.region, shown = out || p.h.mine || reading === p.h.id || (rank.get(key) ?? 0) < TIER_CAP[tier];
              return <Star key={key} p={p} reading={reading === p.h.id} dim={!!reading && reading !== p.h.id} arrive={arrived.has(p.h.id)} glow={glow(p.h)} twin={twin(p.h)} faded={!!read?.(p.h)} onOpen={onOpen}
                hidden={!shown} mark={markMine} />;
            })}
          </Animated.View>
        </View>
      </GestureDetector>
      {/* words over the map are drawn at screen size, never scaled with it: scaled up they turn to pixels */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, veiled]}>
        {!out && regions.map(r => <RegionLabel key={r.key} r={r} x={x} y={y} z={z} />)}
        {!past && !out && (
          <Pin wx={REGION_C[MINE].x} wy={REGION_C[MINE].y - 300} dy={-40} x={x} y={y} z={z}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="lock" size={12} color={C.ink2} />
              <T style={{ fontSize: 13, fontWeight: '500', letterSpacing: 1.6, color: C.ink2 }}>SENİN EVRENİN</T>
            </View>
            <T style={{ fontSize: 10, letterSpacing: 1, color: C.ink3, marginTop: 2 }}>YALNIZCA SEN GÖRÜRSÜN</T>
          </Pin>
        )}
        {inside && rings.map(r => (
          <Pin key={r.label} wx={REGION_C[inside].x} wy={REGION_C[inside].y - r.r} dy={-18} x={x} y={y} z={z}>
            <T style={{ fontSize: 10, letterSpacing: 1.6, color: 'rgba(255,255,255,0.32)' }}>{r.label}</T>
          </Pin>
        ))}
        {markMine && placed.filter(p => p.h.mine).map(p => (
          <Pin key={'b' + p.h.id + p.region} wx={p.x} wy={p.y + 29} dy={2} x={x} y={y} z={z}>
            <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(18,18,27,0.78)', opacity: reading && reading !== p.h.id ? 0.45 : 1 }}>
              <T style={{ fontSize: 10.5, fontWeight: '700', color: C.ink2 }}>Senin</T>
            </View>
          </Pin>
        ))}
      </Animated.View>
      <RegionTitle region={reg} />
    </View>
  );
});

/** a region's soft cloud of colour; it wakes up when you are inside */
function Nebula({ k, on }: { k: string; on: boolean }) {
  const c = REGION_C[k], hue = HUES[REGION_HUE[k]];
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(on ? 1 : 0, { duration: 1000, easing: EASE })); }, [on, p]);
  const st = useAnimatedStyle(() => ({ opacity: 0.5 + 0.5 * p.get(), transform: [{ scale: 1 + 0.18 * p.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: c.x - 410, top: c.y - 410, width: 820, height: 820 }, st]}>
      <Svg width={820} height={820}>
        <Defs><RadialGradient id={`neb${k}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={hue.a} stopOpacity={0.16} /><Stop offset="1" stopColor={hue.a} stopOpacity={0} /></RadialGradient></Defs>
        <Rect width={820} height={820} fill={`url(#neb${k})`} />
      </Svg>
    </Animated.View>
  );
}

/** region names float above each region and stay readable at every zoom */
function RegionLabel({ r, x, y, z }: { r: { key: string; label: string; empty: boolean; locked?: boolean }; x: SharedValue<number>; y: SharedValue<number>; z: SharedValue<number> }) {
  const c = REGION_C[r.key];
  return (
    <>
      <Pin wx={c.x} wy={c.y - 370} x={x} y={y} z={z}>
        <T style={{ fontSize: 13, fontWeight: '300', letterSpacing: 1.6, color: C.ink3 }}>{r.label.toLocaleUpperCase('tr-TR')}</T>
      </Pin>
      {r.locked && <Pin wx={c.x} wy={c.y} dy={-12} x={x} y={y} z={z}><View style={{ opacity: 0.45 }}><Icon name="lock" size={24} color={C.ink3} /></View></Pin>}
      {r.empty && <Pin wx={c.x} wy={c.y} dy={-11} x={x} y={y} z={z}><View style={{ opacity: 0.4 }}><Icon name="check" size={22} color={C.ink3} /></View></Pin>}
    </>
  );
}

/** something pinned to a point of the map but drawn at screen size, so it stays sharp at every zoom */
function Pin({ wx, wy, dy = 0, x, y, z, children }: { wx: number; wy: number; dy?: number; x: SharedValue<number>; y: SharedValue<number>; z: SharedValue<number>; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() + wx * z.get() - 150 }, { translateY: y.get() + wy * z.get() + dy }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 300, alignItems: 'center' }, st]}>{children}</Animated.View>;
}

/** one anonymous Unsaid: a pearl of light, warmer the more it was understood */
function Star({ p, reading, dim, arrive, glow, twin, faded, onOpen, hidden, mark }: { p: Placed; reading: boolean; dim: boolean; arrive: boolean; glow: number; twin: boolean; faded: boolean; onOpen(p: Placed): void; hidden: boolean; mark: boolean }) {
  const reduce = useReducedMotion();
  const hh = hash(p.h.id), marked = !!p.h.mine && mark, s = marked ? 58 : 32 + (hh % 22);
  const bob = useSharedValue(0), a = useSharedValue(arrive && !reduce ? 0 : 1), g = useSharedValue(0), ring = useSharedValue(0), orb = useSharedValue(0), ping = useSharedValue(1), dm = useSharedValue(dim ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    const d = (3.8 + (hh % 30) / 10) * 1000, e = Easing.inOut(Easing.sin), ph = ((hh % 40) / 10 * 1000 % d) / d;
    bob.set(ph); bob.set(withSequence(withTiming(1, { duration: d * (1 - ph), easing: e }), withRepeat(withTiming(0, { duration: d, easing: e }), -1, true)));
    g.set(withRepeat(withTiming(1, { duration: 2300, easing: e }), -1, true));
    orb.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.linear }), -1, false));
  }, [reduce, hh, bob, g, orb]);
  // a new star pops in where it lands (no drift), with one ring opening out of it
  useEffect(() => {
    if (!arrive || reduce) return;
    a.set(0); a.set(withDelay(200, withTiming(1, { duration: 560, easing: SPRING })));
    ping.set(0); ping.set(withDelay(380, withTiming(1, { duration: 900, easing: EASE })));
  }, [arrive, reduce, a, ping]);
  useEffect(() => {
    ring.set(reading && !reduce ? withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }), -1, true) : 0);
    // a landing ping: the moment you arrive at a star, a ring opens out of it
    if (reading && !reduce) { ping.set(0); ping.set(withDelay(380, withTiming(1, { duration: 900, easing: EASE }))); }
  }, [reading, reduce, ring, ping]);
  // while you read one star, the others step back
  useEffect(() => { dm.set(withTiming(dim ? 1 : 0, { duration: reduce ? 0 : 400, easing: EASE })); }, [dim, reduce, dm]);
  // far away the outer stars of a region rest; they come out as you come closer
  const vis = useSharedValue(hidden ? 0 : 1);
  useEffect(() => { vis.set(withTiming(hidden ? 0 : 1, { duration: reduce ? 0 : 450, easing: EASE })); }, [hidden, reduce, vis]);
  const vs = useAnimatedStyle(() => ({ opacity: vis.get(), transform: [{ scale: 0.6 + 0.4 * vis.get() }] }));
  // a read one stays where it is, dimmed and a little smaller
  const fade = faded ? 0.36 : 1, shrink = faded ? 0.82 : 1;
  const ds = useAnimatedStyle(() => ({ opacity: fade * (1 - 0.55 * dm.get()), transform: [{ scale: shrink }] }));
  const ps = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - ping.get()), transform: [{ scale: 1 + 1.6 * ping.get() }] }));
  const float = useAnimatedStyle(() => ({ opacity: Math.min(1, a.get() * 3), transform: [{ translateY: -3 + bob.get() * 6 }, { scale: Math.max(0.02, a.get()) }] }));
  const halo = useAnimatedStyle(() => ({ opacity: GLOW[glow] * (0.85 + 0.15 * g.get()), transform: [{ scale: 0.96 + 0.08 * g.get() }] }));
  const rs = useAnimatedStyle(() => ({ opacity: 0.75 + 0.25 * ring.get(), transform: [{ scale: 1 + 0.1 * ring.get() }] }));
  const os = useAnimatedStyle(() => ({ transform: [{ rotate: `${orb.get() * 360}deg` }] }));
  const hs = s * 2.24;
  return (
    <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={hidden}
      style={[{ position: 'absolute', left: p.x, top: p.y, width: 0, height: 0 }, vs]}>
    <Pressable accessibilityRole="button" accessibilityLabel={p.h.mine ? 'Senin bıraktığın Unsaid' : faded ? 'Okuduğun bir Unsaid' : p.region === 'yeni' ? 'Yeni bir Unsaid' : 'Anonim bir Unsaid'} onPress={() => onOpen(p)}
      style={{ position: 'absolute', left: -Math.max(44, s) / 2, top: -Math.max(44, s) / 2, width: Math.max(44, s), height: Math.max(44, s), alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, float, ds]}>
        {glow > 0 && (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: hs, height: hs }, halo]}>
            <Svg width={hs} height={hs}>
              <Defs><RadialGradient id={`ha${p.h.id}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFECC8" stopOpacity={0.7} /><Stop offset="0.55" stopColor="#FFD696" stopOpacity={0.18} /><Stop offset="1" stopColor="#FFD696" stopOpacity={0} /></RadialGradient></Defs>
              <Rect width={hs} height={hs} fill={`url(#ha${p.h.id})`} />
            </Svg>
          </Animated.View>
        )}
        {twin && !p.h.mine && (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: s + 36, height: s + 36 }, os]}>
            <View style={{ position: 'absolute', left: (s + 36) / 2 - 2.5, top: -2.5, width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 0.9, shadowRadius: 6 }} />
          </Animated.View>
        )}
        <Pearl hue={thoughtHue(p.h.id)} size={s} still />
        {marked && <View pointerEvents="none" style={{ position: 'absolute', width: s + 14, height: s + 14, borderRadius: s, borderWidth: 1.6, borderColor: C.ink2 }} />}
        {reading && <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: s + 24, height: s + 24, borderRadius: s, borderWidth: 2, borderColor: '#fff', shadowColor: '#C8BEFF', shadowOpacity: 0.9, shadowRadius: 12 }, rs]} />}
        {(reading || arrive) && <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: s + 24, height: s + 24, borderRadius: s, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)' }, ps]} />}
      </Animated.View>
    </Pressable>
    </Animated.View>
  );
}

/** inside a cluster its cloud of colour spreads wide, so the open space still feels like that place */
function InsideNebula({ c, a, k }: { c: { x: number; y: number }; a: string; k: string }) {
  const S = 3600;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: c.x - S / 2, top: c.y - S / 2, width: S, height: S }}>
      <Svg width={S} height={S}>
        <Defs><RadialGradient id={`nbi${k}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={a} stopOpacity={0.2} /><Stop offset="0.5" stopColor={a} stopOpacity={0.07} /><Stop offset="1" stopColor={a} stopOpacity={0} /></RadialGradient></Defs>
        <Rect width={S} height={S} fill={`url(#nbi${k})`} />
      </Svg>
    </View>
  );
}

/** a faint ring inside a cluster: past it, the words are older than today, this week, this month (its name is a Pin) */
function RingLine({ c, r }: { c: { x: number; y: number }; r: number }) {
  return <View pointerEvents="none" style={{ position: 'absolute', left: c.x - r, top: c.y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.1)' }} />;
}

/** your own universe as one cluster of the sky: a pearl per Unsaid inside a locked ring. Only drawn on your phone. */
function MineCluster({ dots, onPress }: { dots: MineDot[]; onPress(): void }) {
  const c = REGION_C[MINE], R = 300;
  const shown = dots.slice(0, 30);
  const hue = HUES[REGION_HUE[MINE]];
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: c.x - 410, top: c.y - 410, width: 820, height: 820 }}>
        <Svg width={820} height={820}>
          <Defs><RadialGradient id="nebsen" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={hue.a} stopOpacity={0.24} /><Stop offset="1" stopColor={hue.a} stopOpacity={0} /></RadialGradient></Defs>
          <Rect width={820} height={820} fill="url(#nebsen)" />
        </Svg>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Senin evrenin, ${dots.length} Unsaid. Yalnızca sen görürsün. Dokun ve içeri gir.`} onPress={() => { feel('whoosh'); onPress(); }}
        style={{ position: 'absolute', left: c.x - R, top: c.y - R, width: R * 2, height: R * 2, borderRadius: R, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(200,190,255,0.28)' }}>
        {shown.map((d, i) => {
          const a = i * 2.39996, r = shown.length === 1 ? 0 : 52 * Math.sqrt(i + 0.7);
          return <View key={d.id} pointerEvents="none" style={{ position: 'absolute', left: R + Math.cos(a) * r - 28, top: R + Math.sin(a) * r - 28 }}><Pearl hue={d.hue} size={56} sealed={d.sealed} draft={d.draft} still /></View>;
        })}
        {!dots.length && <View pointerEvents="none" style={{ position: 'absolute', left: R - 14, top: R - 14, opacity: 0.5 }}><Icon name="pen" size={28} color={C.ink2} /></View>}
      </Pressable>
    </>
  );
}

/** the edges of the sky take on the region's colour */
function Tint({ region }: { region: string | null }) {
  // keep the last region's colour while the tint fades out
  const [hue, setHue] = useState(region);
  if (region && region !== hue) setHue(region);
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(region ? 1 : 0, { duration: 1100, easing: EASE })); }, [region, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get() }));
  const h = HUES[REGION_HUE[hue ?? 'yeni']];
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id="rtint" cx="0.5" cy="0.55" r="0.7" gradientTransform="translate(0.5 0.55) scale(1.714 1) translate(-0.5 -0.55)"><Stop offset="0.35" stopColor={h.a} stopOpacity={0} /><Stop offset="1" stopColor={h.a} stopOpacity={0.3} /></RadialGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#rtint)" />
      </Svg>
    </Animated.View>
  );
}

/** the region's name appears once as you enter, wide-spaced and glowing, then fades */
function RegionTitle({ region }: { region: string | null }) {
  const [label, setLabel] = useState<string | null>(null);
  if (region && REGION_NAME[region] !== label) setLabel(REGION_NAME[region]);
  const p = useSharedValue(0);
  useEffect(() => {
    if (!region) { p.set(withTiming(0, { duration: 300 })); return; }
    p.set(0); p.set(withTiming(1, { duration: 2600, easing: Easing.linear }));
  }, [region, p]);
  const st = useAnimatedStyle(() => {
    const k = p.get(); const inn = Math.min(1, k / 0.18);
    const op = k < 0.18 ? inn : k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    return { opacity: op, transform: [{ translateY: k < 0.18 ? 8 * (1 - inn) : -4 * Math.max(0, (k - 0.7) / 0.3) }], letterSpacing: 3.84 + (1 - inn) * 2 };
  });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 182, alignItems: 'center' }}>
      <Animated.Text style={[{ fontFamily: 'Manrope_300Light', fontSize: 12, color: 'rgba(255,255,255,0.85)', textShadowColor: 'rgba(190,180,255,0.6)', textShadowRadius: 18 }, st]}>{(label ?? '').toLocaleUpperCase('tr-TR')}</Animated.Text>
    </View>
  );
}
