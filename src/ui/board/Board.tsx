import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { ui, useUI } from '../../state/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing, runOnJS, useAnimatedProps, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, useCompetingGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, Polyline, RadialGradient, Stop } from 'react-native-svg';
import { receivedLights } from '../../domain/human.ts';
import type { Unsaid } from '../../domain/types.ts';
import { activeGrants, blocksOf, clamp, entryLabel, hash, isSealed, kindOf, pearlSize, sealReady } from '../../domain/rules.ts';
import { fmtD, fmtShort } from '../../domain/format.ts';
import { Icon } from '../Icon';
import { Pearl } from '../Pearl';
import { Image } from 'expo-image';
import { uriOf } from '../../data/assets';
import { T } from '../kit';
import { useSky } from '../sky/SkyContext';
import { C } from '../theme';
import { TOP, ZMAX, ZMIN, defaultCam, fitCam, galaxyScale, type Cam } from './camera';


import { CAM as EASE, EASE as SOFT, SPRING } from '../motion';
import { useFX } from '../fx';
import { feel } from '../feel';

/** labels are laid out this many times larger, then scaled down: crisp text even at the closest zoom */
const LABEL_K = 3;
const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);
/** the constellation draws itself once per app run */
let constelDone = false;

type Props = {
  list: Unsaid[];
  now: number;
  camera: Cam | null;
  hintSeen: boolean;
  onOpen(id: string): void;
  onMove(id: string, pos: { x: number; y: number }): void;
  onCam(c: Cam): void;
  onHintSeen(): void;
  onToHuman(): void;
  /** Sen → Fotoğraf önizlemesi */
  photoPreviews?: boolean;
};

/** v3's board: your Unsaids on a spiral in your own galaxy. Drag to travel, pinch to zoom, hold a star to move it. */
export function Board({ list, now, camera, hintSeen, onOpen, onMove, onCam, onHintSeen, onToHuman, photoPreviews }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const sky = useSky();
  const top = useSafeAreaInsets().top + TOP;
  const start = camera ?? defaultCam(W, H, list, top);
  const x = useSharedValue(start.x), y = useSharedValue(start.y), z = useSharedValue(start.z);
  const gs = useSharedValue(galaxyScale(list));
  const diving = useSharedValue<string | null>(null);
  const overshoot = useSharedValue(0);
  const returnTo = useRef<Cam | null>(null);

  useEffect(() => { gs.set(galaxyScale(list)); }, [list, gs]);
  // the saved camera was cleared (e.g. after adding samples): frame everything again
  useEffect(() => {
    if (camera) return;
    const c = defaultCam(W, H, list, top); x.set(c.x); y.set(c.y); z.set(c.z);
  }, [camera, W, H, list, x, y, z, top]);

  // the sky follows the board: parallax stars and your galaxy centred on the spiral
  useAnimatedReaction(() => [x.get(), y.get(), z.get(), gs.get()] as const, ([cx, cy, cz, g]) => {
    sky.cam.set({ x: cx, y: cy, z: cz });
    sky.galaxy.set({ kind: 'me', x: cx, y: cy, z: cz * g, a: 1 });
  });
  useFocusEffect(useCallback(() => {
    sky.galaxy.set({ kind: 'me', x: x.get(), y: y.get(), z: z.get() * gs.get(), a: 1 });
    const back = returnTo.current;
    if (back) {
      returnTo.current = null;
      const t = { duration: reduce ? 0 : 450, easing: EASE };
      x.set(withTiming(back.x, t)); y.set(withTiming(back.y, t)); z.set(withTiming(back.z, t));
      diving.set(null);
    } else if (ui.get().intoMine && !reduce) {
      // arriving from the sky: the same zoom keeps going, from far away into your galaxy
      ui.set({ intoMine: false });
      const cz = z.get(), cx = x.get(), cy = y.get(), z0 = cz * 0.3;
      const wx = (W / 2 - cx) / cz, wy = (H / 2 - cy) / cz;
      x.set(W / 2 - wx * z0); y.set(H / 2 - wy * z0); z.set(z0);
      const t = { duration: 750, easing: EASE };
      x.set(withTiming(cx, t)); y.set(withTiming(cy, t)); z.set(withTiming(cz, t));
    } else ui.set({ intoMine: false });
  }, [reduce, x, y, z, diving, sky, gs, W, H]));
  // a decision moved the camera (back home, centred on the new star): jump there
  useEffect(() => {
    if (!camera) return;
    if (Math.abs(camera.x - x.get()) > 0.5 || Math.abs(camera.y - y.get()) > 0.5 || Math.abs(camera.z - z.get()) > 0.001) { x.set(camera.x); y.set(camera.y); z.set(camera.z); }
  }, [camera, x, y, z]);

  const save = useCallback(() => onCam({ x: x.get(), y: y.get(), z: z.get() }), [onCam, x, y, z]);
  const animateTo = useCallback((c: Cam) => {
    const t = { duration: reduce ? 0 : 450, easing: EASE };
    x.set(withTiming(c.x, t)); y.set(withTiming(c.y, t)); z.set(withTiming(c.z, t));
    onCam(c);
  }, [reduce, x, y, z, onCam]);
  const zoomAt = useCallback((f: number, px: number, py: number) => {
    const cz = z.get();
    if (f < 1 && cz <= ZMIN + 0.001) { overshoot.set(overshoot.get() + 1.1); if (overshoot.get() > 1) { overshoot.set(0); onToHuman(); } return; }
    const nz = clamp(cz * f, ZMIN, ZMAX); const wx = (px - x.get()) / cz, wy = (py - y.get()) / cz;
    animateTo({ z: nz, x: px - wx * nz, y: py - wy * nz });
  }, [z, x, y, overshoot, onToHuman, animateTo]);

  /* ---------- gestures ---------- */
  const pinch0 = useSharedValue(1), edged = useSharedValue(false);
  const pan = usePanGesture({
    minDistance: 7,
    onActivate: () => { 'worklet'; if (!hintSeen) runOnJS(onHintSeen)(); },
    onUpdate: e => { 'worklet'; x.set(x.get() + e.changeX); y.set(y.get() + e.changeY); },
    onDeactivate: () => { 'worklet'; runOnJS(save)(); },
  });
  const pinch = usePinchGesture({
    onActivate: () => { 'worklet'; pinch0.set(z.get()); edged.set(false); },
    onUpdate: e => {
      'worklet';
      // pinching further out at the smallest size leaves for Gökyüzü
      if (!edged.get() && pinch0.get() * e.scale < ZMIN * 0.72 && pinch0.get() <= ZMIN * 1.6) { edged.set(true); runOnJS(onToHuman)(); return; }
      // runs on the UI thread: only plain math here (calling a regular JS helper crashes the app)
      const sc = e.scaleChange > 0 ? e.scaleChange : 1;
      const cz = z.get(), nz = Math.min(ZMAX, Math.max(ZMIN, cz * sc)), f = nz / cz;
      x.set(e.focalX - (e.focalX - x.get()) * f); y.set(e.focalY - (e.focalY - y.get()) * f); z.set(nz);
    },
    onDeactivate: () => { 'worklet'; runOnJS(save)(); },
  });
  const dbl = useTapGesture({
    numberOfTaps: 2,
    onActivate: e => { 'worklet'; runOnJS(zoomAt)(1.6, e.x, e.y); },
  });
  const gesture = useSimultaneousGestures(pan, pinch, dbl);

  const open = useCallback((u: Unsaid) => {
    void Haptics.selectionAsync().catch(() => {});
    if (reduce) { onOpen(u.id); return; }
    // dive into the star, then open it; coming back flies out again
    returnTo.current = { x: x.get(), y: y.get(), z: z.get() };
    const zz = 2.6;
    diving.set(u.id);
    const t = { duration: 450, easing: EASE };
    x.set(withTiming(W / 2 - u.pos.x * zz, t)); y.set(withTiming(H / 2 - u.pos.y * zz, t)); z.set(withTiming(zz, t));
    sky.warp.set(Math.max(sky.warp.get(), 0.022 * 0.45));
    setTimeout(() => onOpen(u.id), 400);
  }, [reduce, onOpen, x, y, z, diving, W, H, sky]);

  const world = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: z.get() }] }));
  const atMin = useAnimatedStyle(() => {
    const on = z.get() <= ZMIN + 0.001;
    return { opacity: withTiming(on ? 1 : 0, { duration: 250 }), transform: [{ scale: withTiming(on ? 1 : 0.9, { duration: 250 }) }] };
  });
  const [edgeOn, setEdgeOn] = useState(false);
  useAnimatedReaction(() => z.get() <= ZMIN + 0.001, (on, prev) => { if (on !== prev) runOnJS(setEdgeOn)(on); });

  const sorted = useMemo(() => [...list].sort((a, b) => a.createdAt - b.createdAt), [list]);

  /* ---------- landing: after a decision you come back zooming out, the new star pops into place ---------- */
  const focused = useIsFocused();
  const { settleId } = useUI();
  const landing = focused && settleId ? list.find(u => u.id === settleId) ?? null : null;
  const back = useSharedValue(1);
  useEffect(() => {
    if (!landing) return;
    if (!reduce) { back.set(0); back.set(withTiming(1, { duration: 600, easing: SOFT })); }
    const t = setTimeout(() => ui.set({ settleId: null }), 1700);
    return () => clearTimeout(t);
  }, [landing, reduce, back]);
  const zoomback = useAnimatedStyle(() => ({ opacity: back.get(), transform: [{ scale: 1.15 - 0.15 * back.get() }] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, zoomback]}>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} accessibilityLabel="Kişisel Alan. Sürükleyerek gezin, iki parmakla yakınlaştır, bir Unsaid’i taşımak için basılı tut.">
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, transformOrigin: 'left top' }, world]}>
            <Constellation list={sorted} z={z} />
            {list.map(u => <Obj key={u.id} u={u} now={now} z={z} diving={diving} settle={landing?.id === u.id && !reduce} preview={!!photoPreviews} onOpen={open} onMove={onMove} />)}
          </Animated.View>
        </View>
      </GestureDetector>

      {!hintSeen && (
        <Animated.View pointerEvents="none" style={[s.hint, { bottom: 100 }]}>
          <Icon name="orbs" size={14} color={C.ink2} />
          <T style={{ fontSize: 12, color: C.ink2 }}>Sürükle · yakınlaştır</T>
        </Animated.View>
      )}

      <Animated.View pointerEvents={edgeOn ? 'auto' : 'none'} style={[s.edgeWrap, atMin]}>
        <Pressable accessibilityRole="button" onPress={onToHuman} style={s.edge}>
          <Icon name="globe" size={16} />
          <T style={{ fontSize: 14, fontWeight: '600' }}>Gökyüzü</T>
          <Icon name="arrow" size={16} />
        </Pressable>
      </Animated.View>

      <View style={s.zoomctl}>
        {([['in', 'plus', 'Yakınlaştır'], ['out', 'minus', 'Uzaklaştır'], ['fit', 'fit', 'Tümünü sığdır']] as const).map(([d, ic, label], i) => (
          <Pressable key={d} accessibilityRole="button" accessibilityLabel={label}
            onPress={() => {
              void Haptics.selectionAsync().catch(() => {});
              if (d === 'fit') animateTo(fitCam(W, H, list, ZMIN, top)); else zoomAt(d === 'in' ? 1.35 : 1 / 1.35, W / 2, H / 2);
            }}
            style={({ pressed }) => [s.zbtn, i > 0 && { borderTopWidth: 1, borderTopColor: C.hair }, pressed && { backgroundColor: C.fill1 }]}>
            <Icon name={ic} size={18} />
          </Pressable>
        ))}
      </View>
      {landing && !reduce && <LandRing key={landing.id} x={x.get() + landing.pos.x * z.get()} y={y.get() + landing.pos.y * z.get()} size={pearlSize(landing) * z.get()} />}
    </Animated.View>
  );
}

/** two light rings spread from where the new star lands */
function LandRing({ x, y, size: s0 }: { x: number; y: number; size: number }) {
  const size = Math.max(40, s0);
  const fx = useFX();
  const a = useSharedValue(0), b = useSharedValue(0);
  useEffect(() => {
    // v3: 420 ms after landing, two rings and a small sparkle
    const e = { duration: 1600, easing: Easing.bezier(0.2, 0.7, 0.3, 1) };
    a.set(withDelay(420, withTiming(1, e))); b.set(withDelay(670, withTiming(1, e)));
    // the pop peaks here: sparkle and a small tap you can feel
    const t = setTimeout(() => { fx.burst('sparkle', x, y, { n: 18 }); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }, 420);
    return () => clearTimeout(t);
  }, [a, b, fx, x, y]);
  const ra = useAnimatedStyle(() => ({ opacity: a.get() > 0 ? 1 - a.get() : 0, transform: [{ scale: 0.6 + a.get() * 2.2 }] }));
  const rb = useAnimatedStyle(() => ({ opacity: b.get() > 0 ? 1 - b.get() : 0, transform: [{ scale: 0.6 + b.get() * 2.2 }] }));
  const st = { position: 'absolute' as const, left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size };
  return (
    <>
      <Animated.View pointerEvents="none" style={[st, { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' }, ra]} />
      <Animated.View pointerEvents="none" style={[st, { borderWidth: 1, borderColor: 'rgba(200,190,255,0.5)' }, rb]} />
    </>
  );
}

/* ---------- one star ---------- */
function Obj({ u, now, z, diving, settle, preview, onOpen, onMove }: { u: Unsaid; now: number; z: SharedValue<number>; diving: SharedValue<string | null>; settle: boolean; preview: boolean; onOpen(u: Unsaid): void; onMove(id: string, pos: { x: number; y: number }): void }) {
  // a new star pops into place (no slide): it starts hidden so it never flashes in before the pop
  const land = useSharedValue(settle ? 0 : 1);
  useEffect(() => { if (settle) { land.set(0); land.set(withDelay(260, withTiming(1, { duration: 560, easing: SPRING }))); } }, [settle, land]);
  const reduce = useReducedMotion();
  const size = pearlSize(u), h = hash(u.id);
  const sealed = isSealed(u), ready = sealReady(u, now);
  const px = useSharedValue(u.pos.x), py = useSharedValue(u.pos.y), lifted = useSharedValue(0);
  useEffect(() => { px.set(u.pos.x); py.set(u.pos.y); }, [u.pos.x, u.pos.y, px, py]);

  // each star floats on its own slow rhythm
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    // v3: alternate -3px ↔ 3px over 4.5–7.4 s, each star starting at its own point in the cycle
    const d = (4.5 + (h % 30) / 10) * 1000, phase = (((h % 50) / 10) * 1000 % d) / d;
    const e = Easing.inOut(Easing.sin);
    bob.set(phase);
    bob.set(withSequence(withTiming(1, { duration: d * (1 - phase), easing: e }), withRepeat(withTiming(0, { duration: d, easing: e }), -1, true)));
  }, [reduce, h, bob]);

  const tap = useTapGesture({ runOnJS: true, onActivate: () => onOpen(u) });
  const drag = usePanGesture({
    activateAfterLongPress: 420,
    onActivate: () => { 'worklet'; lifted.set(withTiming(1, { duration: 200 })); runOnJS(lift)(); },
    onUpdate: e => { 'worklet'; px.set(px.get() + e.changeX / z.get()); py.set(py.get() + e.changeY / z.get()); },
    onDeactivate: () => { 'worklet'; lifted.set(withTiming(0, { duration: 200 })); runOnJS(drop)(Math.round(px.get()), Math.round(py.get())); },
  });
  function lift() { feel('pop'); }
  function drop(nx: number, ny: number) { void Haptics.selectionAsync().catch(() => {}); onMove(u.id, { x: nx, y: ny }); }
  const g = useCompetingGestures(drag, tap);

  const box = useAnimatedStyle(() => {
    const dv = diving.get();
    return {
      transform: [{ translateX: px.get() - 70 }, { translateY: py.get() - size / 2 }],
      opacity: withTiming(dv && dv !== u.id ? 0 : 1, { duration: 250 }),
      zIndex: lifted.get() > 0 ? 5 : 0,
    };
  });
  const float = useAnimatedStyle(() => ({ opacity: Math.min(1, land.get() * 3), transform: [{ translateY: -3 + bob.get() * 6 }, { scale: (1 + lifted.get() * 0.18) * Math.max(0.02, land.get()) }] }));
  const label = useAnimatedStyle(() => {
    const zz = z.get(), show = zz > 1.35 || lifted.get() > 0;
    // drawn LABEL_K times larger and shrunk back, so it stays sharp at any zoom
    return { opacity: withTiming(show ? 1 : 0, { duration: 400 }), transform: [{ scale: 1 / (zz * LABEL_K) }] };
  });
  const badges = useAnimatedStyle(() => ({ opacity: withTiming(z.get() < 0.5 ? 0 : 1, { duration: 300 }) }));

  // v3: with photo previews on, a photo Unsaid shows its picture inside the star
  const photo = preview && !sealed && kindOf(blocksOf(u)) === 'photo' ? uriOf(blocksOf(u)[0].assetId) : null;
  // v3: an Unsaid of yours that people understood glows warm in your universe
  const lit = receivedLights(u, now).length > 0;
  let title: string, sub: string;
  if (sealed) { title = ready ? 'Açılmaya hazır' : 'Mühürlü'; sub = u.sealedUntil ? fmtD(u.sealedUntil) : ''; }
  else { title = photo ? 'Fotoğraf' : entryLabel(u); sub = (u.state === 'draft' ? 'Taslak · ' : '') + fmtShort(u.createdAt) + (u.versions.length > 1 ? ` · ${u.versions.length} sürüm` : '') + (u.demo ? ' · örnek' : ''); }
  const aria = sealed ? `Mühürlü Unsaid, ${ready ? 'açılmaya hazır' : `${fmtD(u.sealedUntil ?? 0)} tarihinde açılabilir`}` : `${u.state === 'draft' ? 'Taslak' : 'Gizli'}: ${title}`;
  const grants = activeGrants(u, now).length > 0;
  const rem = u.reminder?.state === 'scheduled';
  const pub = !!u.public && ['pending', 'published'].includes(u.public.state);

  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 140, alignItems: 'center' }, box]}>
      <GestureDetector gesture={g}>
        <Animated.View accessible accessibilityRole="button" accessibilityLabel={aria} style={[{ width: size, height: size }, float]}>
          {lit && (
            <View pointerEvents="none" style={{ position: 'absolute', left: -size * 0.62, top: -size * 0.62, width: size * 2.24, height: size * 2.24, opacity: 0.62 }}>
              <Svg width={size * 2.24} height={size * 2.24}>
                <Defs><RadialGradient id={`lit${u.id}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFECC8" stopOpacity={0.7} /><Stop offset="0.55" stopColor="#FFD696" stopOpacity={0.18} /><Stop offset="1" stopColor="#FFD696" stopOpacity={0} /></RadialGradient></Defs>
                <Circle cx={size * 1.12} cy={size * 1.12} r={size * 1.12} fill={`url(#lit${u.id})`} />
              </Svg>
            </View>
          )}
          <Pearl hue={u.hue} size={size} sealed={sealed} ready={ready} draft={u.state === 'draft'} />
          {photo && <Image source={{ uri: photo }} contentFit="cover" style={{ position: 'absolute', left: size * 0.08, top: size * 0.08, width: size * 0.84, height: size * 0.84, borderRadius: size }} />}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, badges]}>
            {grants && <Moon />}
            {rem && <View style={[s.badge, { right: -4, top: -2 }]}><Icon name="bell" size={13} stroke={2} color={C.ink2} /></View>}
            {pub && <View style={[s.badge, { left: -4, top: -2 }]}><Icon name="globe" size={13} stroke={2} color={C.ink2} /></View>}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      <Animated.View pointerEvents="none" style={[{ alignItems: 'center', transformOrigin: 'top', marginTop: 4, width: 118 * LABEL_K }, label]}>
        <T numberOfLines={5} style={{ fontSize: 12 * LABEL_K, lineHeight: 15.6 * LABEL_K, color: C.ink2, textAlign: 'center', maxWidth: 118 * LABEL_K }}>{title}</T>
        {!!sub && <T numberOfLines={1} style={{ fontSize: 10 * LABEL_K, color: C.ink3, marginTop: 1 * LABEL_K }}>{sub}</T>}
      </Animated.View>
    </Animated.View>
  );
}

/** a small moon orbits a star that has been sent to someone */
function Moon() {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => { if (!reduce) v.set(withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false)); }, [reduce, v]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.get() * 360}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', inset: -14 }, st]}>
      <View style={{ position: 'absolute', left: '50%', top: -1, width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: '#9DB8F2', borderWidth: 2, borderColor: '#C9D8F7' }} />
    </Animated.View>
  );
}

/** a thin line joining your stars in the order you wrote them */
function Constellation({ list, z }: { list: Unsaid[]; z: SharedValue<number> }) {
  const reduce = useReducedMotion();
  const pts = list.map(u => u.pos);
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const off = useSharedValue(constelDone || reduce ? 0 : len);
  useEffect(() => {
    if (constelDone || reduce || len === 0) return;
    off.set(withDelay(500, withTiming(0, { duration: 3200, easing: EASE })));
    constelDone = true;
  }, [len, reduce, off]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: off.get(), strokeWidth: 1 / z.get() }));
  if (pts.length < 2) return null;
  const minX = Math.min(...pts.map(p => p.x)) - 10, minY = Math.min(...pts.map(p => p.y)) - 10;
  const maxX = Math.max(...pts.map(p => p.x)) + 10, maxY = Math.max(...pts.map(p => p.y)) + 10;
  return (
    <Svg pointerEvents="none" style={{ position: 'absolute', left: minX, top: minY }} width={maxX - minX} height={maxY - minY}>
      <AnimatedPolyline points={pts.map(p => `${p.x - minX},${p.y - minY}`).join(' ')} fill="none" stroke="rgba(220,215,255,0.17)"
        strokeDasharray={[len + 1, len + 1]} animatedProps={props} />
    </Svg>
  );
}

const s = StyleSheet.create({
  hint: { position: 'absolute', left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.035)' },
  edgeWrap: { position: 'absolute', zIndex: 10, left: 0, right: 0, top: '50%', alignItems: 'center', marginTop: -22 },
  edge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, backgroundColor: 'rgba(18,18,27,0.78)', borderWidth: 1, borderColor: C.line },
  zoomctl: { position: 'absolute', zIndex: 10, right: 14, bottom: 96, borderRadius: 14, backgroundColor: C.glass, borderWidth: 1, borderColor: C.hair, overflow: 'hidden' },
  zbtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', zIndex: 2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,18,27,0.78)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)' },
});
