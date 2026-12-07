import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../state/store';
import { ui, useUI } from '../../state/ui';
import type { Unsaid } from '../../domain/types.ts';
import { blocksOf, keep, needsSupport, publish, textOf, textOfBlocks } from '../../domain/rules.ts';
import { track } from '../../net/usage';
import { useFeedback } from '../../ui/feedback';
import { condenseTotal, useFX } from '../../ui/fx';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { IconBtn, T } from '../../ui/kit';
import { Pearl } from '../../ui/Pearl';
import { Switch } from '../../ui/Sheet';
import { DeleteSheet } from '../../ui/sheets/DeleteSheet';
import { RemindSheet } from '../../ui/sheets/RemindSheet';
import { SealSheet } from '../../ui/sheets/SealSheet';
import { useSky } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';
import { SPRING } from '../../ui/motion';
import { feel } from '../../ui/feel';

type Act = 'd-keep' | 'd-seal' | 'd-share' | 'd-remind' | 'd-draft' | 'del';
const DECIDE: { act: Act; icon: IconName; label: string; sub: string; def?: boolean }[] = [
  { act: 'd-keep', icon: 'lock', label: 'Gizli tut', sub: 'Yalnızca sende kalır', def: true },
  { act: 'd-seal', icon: 'clock', label: 'Mühürle', sub: 'Seçtiğin güne dek kilitli' },
  { act: 'd-share', icon: 'send', label: 'Birine gönder', sub: 'Gizli bir linkle' },
  { act: 'd-remind', icon: 'bell', label: 'Hatırlat', sub: 'Sana geri getirir' },
  { act: 'd-draft', icon: 'edit', label: 'Taslak kalsın', sub: 'Sonra devam edersin' },
  { act: 'del', icon: 'wind', label: 'Unut', sub: 'Siler, bırakıp gidersin' },
];
const PUB_BLOCKED = new Set<Act>(['d-seal', 'd-draft', 'del']);
const CORE = 124;

/** After Bitti: your star in the middle, six choices around it. Tap one, or drag the star onto it. */
export default function Decide() {
  const { id, born } = useLocalSearchParams<{ id: string; born?: string }>();
  const { get, update, remove, restore, setApp, now: clock } = useStore();
  const { hud, toast } = useFeedback();
  const fx = useFX();
  const sky = useSky();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { dec } = useUI();
  const u = get(id);
  const [sheet, setSheet] = useState<null | 'seal' | 'remind' | 'del'>(null);
  const [wait, setWait] = useState(born === '1' && !reduce);
  const [near, setNear] = useState<number>(-1);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const coreRef = useRef<ComponentRef<typeof View>>(null);
  const gone = useRef(false);
  /** Unut: the whole screen fades and lifts away */
  const fade = useSharedValue(1);
  const screen = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: (1 - fade.get()) * -12 }] }));

  useFocusEffect(useCallback(() => { sky.galaxy.set(null); }, [sky]));

  const t = u ? textOf(u) : '';
  const canPub = !!t.trim();
  const pub = !!(dec && dec.pub && dec.id === id && canPub);
  const R = Math.round(Math.min(150, Math.max(110, (Math.min(W, 560) - 100) / 2)));
  const cx = box ? box.w / 2 : 0, cy = box ? box.h / 2 : 0;
  const optPos = (i: number) => { const a = ((-90 + i * 60) * Math.PI) / 180; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R }; };

  /* ---------- birth: the words land, the star appears with a flash ---------- */
  const coreS = useSharedValue(born === '1' && !reduce ? 0.12 : 0.2), coreO = useSharedValue(0);
  const shock = useSharedValue(0), flash = useSharedValue(0), breathe = useSharedValue(0), bob = useSharedValue(0);
  const dx = useSharedValue(0), dy = useSharedValue(0), fly = useSharedValue(1);
  const startBreath = useCallback(() => { if (!reduce) breathe.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true)); }, [reduce, breathe]);
  const birth = useCallback(() => {
    // v3 coreborn .85s: 0 → 45% grows to 1.14 and appears, 45% → 100% settles to 1, each on the soft spring curve
    coreO.set(withTiming(1, { duration: 382, easing: SPRING }));
    coreS.set(withSequence(withTiming(1.14, { duration: 382, easing: SPRING }), withTiming(1, { duration: 468, easing: SPRING })));
    shock.set(withTiming(1, { duration: 900, easing: Easing.bezier(0.2, 0.7, 0.3, 1) }));
    flash.set(withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
    feel('pop');
    coreRef.current?.measureInWindow((x, y, w, h) => fx.burst('sparkle', x + w / 2, y + h / 2, { n: 22 }));
    setWait(false); setTimeout(startBreath, 900);
  }, [coreO, coreS, shock, flash, fx, startBreath]);

  useEffect(() => {
    if (!box) return;
    if (born === '1' && !reduce) {
      // the words were put on screen by the writing sheet; now pull them into the star
      coreRef.current?.measureInWindow((x, y, w, h) => {
        const total = fx.condenseTo(x + w / 2, y + h / 2) || condenseTotal(0);
        setTimeout(birth, Math.max(0, total - 160));
      });
    } else {
      coreO.set(withTiming(1, { duration: 700, easing: SPRING })); coreS.set(withTiming(1, { duration: 700, easing: SPRING })); setTimeout(startBreath, 700);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box !== null]);
  useEffect(() => { if (!reduce) bob.set(pub ? withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.sin) }), -1, true) : withTiming(0, { duration: 300 })); }, [pub, reduce, bob]);

  /* ---------- after a decision: back into your universe, centred on this star ---------- */
  const landHome = useCallback((e: Unsaid) => {
    gone.current = true;
    setApp(a => ({ ...a, camera: { z: 1, x: W / 2 - e.pos.x, y: H * 0.63 - e.pos.y } }));
    ui.set({ settleId: e.id, quietUntil: clock() + 10 * 60e3, dec: null });
    router.dismissTo('/');
  }, [setApp, W, H, clock]);

  /** let go into the sky: after home, the sky opens on its star */
  const toSky = (e: Unsaid) => { ui.set({ skyTo: e.id, letGo: e.id }); setTimeout(() => router.navigate('/gokyuzu'), 30); };
  /** with "Gökyüzüne de bırak" on: an anonymous, redacted copy goes for review */
  const withPub = (e: Unsaid) => {
    if (!pub) return e;
    const p = publish(e, textOfBlocks(blocksOf(e)), clock());
    // written from a cluster of the sky (or picked there): it lands in that cluster, not in a guess
    const th = dec?.theme;
    return th && p.public ? { ...p, public: { ...p.public, theme: th } } : p;
  };

  const [launch, setLaunch] = useState(false);
  const act = (a: Act) => {
    if (!u || gone.current) return;
    if (pub && PUB_BLOCKED.has(a)) return;
    const now = clock();
    switch (a) {
      case 'd-keep': {
        const e = withPub(keep(u, now)); update(e);
        if (pub && !reduce) { feel('whoosh'); setLaunch(true); coreO.set(withTiming(0, { duration: 200 })); setTimeout(() => { landHome(e); toSky(e); hud('globe', 'Gökyüzüne bırakıldı'); }, 900); return; }
        feel('success'); landHome(e); if (pub) toSky(e); hud(pub ? 'globe' : 'lock', pub ? 'Gökyüzüne bırakıldı' : 'Gizli tutuldu'); return;
      }
      case 'd-seal': update(keep(u, now)); setSheet('seal'); return;
      case 'd-remind': update(withPub(keep(u, now))); setSheet('remind'); return;
      case 'd-share': { const e = withPub(keep(u, now)); update(e); landHome(e); setTimeout(() => router.push({ pathname: '/share/[id]', params: { id: e.id } }), 60); return; }
      case 'd-draft': landHome(u); toast('Taslak olarak kaydedildi.'); return;
      case 'del': setSheet('del'); return;
    }
  };

  /* ---------- drag the star onto a choice ---------- */
  const nearest = (x: number, y: number) => {
    let best = -1, bd = 70;
    DECIDE.forEach((o, i) => { if (pub && PUB_BLOCKED.has(o.act)) return; const p = optPos(i); const d = Math.hypot(p.x - 8 - x, p.y - 8 - y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const lastNear = useRef(-1);
  const onMove = (x: number, y: number) => {
    const n = nearest(cx + x, cy + y);
    if (n !== lastNear.current) { lastNear.current = n; setNear(n); if (n >= 0) void Haptics.selectionAsync().catch(() => {}); }
  };
  const onDrop = (x: number, y: number) => {
    const n = nearest(cx + x, cy + y); lastNear.current = -1; setNear(-1);
    if (n < 0) { dx.set(withTiming(0, { duration: 360 })); dy.set(withTiming(0, { duration: 360 })); return; }
    const p = optPos(n);
    const fl = { duration: 350, easing: Easing.bezier(0.5, 0, 0.5, 1) };
    dx.set(withTiming(p.x - 8 - cx, fl)); dy.set(withTiming(p.y - 8 - cy, fl)); fly.set(withTiming(0, fl));
    feel('select');
    setTimeout(() => act(DECIDE[n].act), reduce ? 0 : 340);
  };
  const pan = usePanGesture({
    onBegin: () => { 'worklet'; runOnJS(tapHaptic)(); },
    onUpdate: e => { 'worklet'; dx.set(e.translationX); dy.set(e.translationY); runOnJS(onMove)(e.translationX, e.translationY); },
    onDeactivate: e => { 'worklet'; runOnJS(onDrop)(e.translationX, e.translationY); },
  });

  const coreStyle = useAnimatedStyle(() => ({
    opacity: coreO.get() * fly.get(),
    transform: [{ translateX: dx.get() }, { translateY: dy.get() - bob.get() * 6 }, { scale: coreS.get() * (0.3 + 0.7 * fly.get()) * (1 + breathe.get() * 0.08) }],
  }));
  const shockStyle = useAnimatedStyle(() => ({ opacity: shock.get() > 0 && shock.get() < 1 ? 0.95 * (1 - shock.get()) : 0, transform: [{ scale: 0.5 + shock.get() * 2.1 }] }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.get() > 0 && flash.get() < 1 ? 0.9 * (1 - flash.get()) : 0, transform: [{ scale: 0.4 + flash.get() * 0.9 }] }));

  if (!u) return null;
  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, screen]}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri, yazmaya dön" onPress={() => router.replace({ pathname: '/compose', params: { id: u.id } })} />
      </View>
      {!!t && <Fade show={!wait} delay={200}><T numberOfLines={2} style={{ textAlign: 'center', fontSize: 18, fontWeight: '500', color: C.ink2, marginHorizontal: 28 }}>{`“${t}”`}</T></Fade>}
      <Fade show={!wait} delay={400}><T style={{ textAlign: 'center', fontSize: 14, color: C.ink3, marginTop: 8, marginHorizontal: 28 }}>Ne olsun? Birine dokun ya da yıldızı üstüne sürükle.</T></Fade>
      {needsSupport(t) && (
        <View style={{ marginTop: 6, marginHorizontal: 16, padding: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(255,215,160,0.09)', flexDirection: 'row', alignItems: 'center', gap: 12, zIndex: 4 }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14.5, fontWeight: '600' }}>Zor bir an mı?</T>
            <T style={{ fontSize: 13.5, lineHeight: 18, color: C.ink2 }}>Kendini güvende hissetmiyorsan şimdi 112’yi arayabilirsin. Yalnız değilsin.</T>
          </View>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('tel:112')} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 10, backgroundColor: C.fill1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="bell" size={14} /><T style={{ fontSize: 14, fontWeight: '500' }}>112</T>
          </Pressable>
        </View>
      )}

      <View style={{ flex: 1, minHeight: 380 }} onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box && (
          <>
            <Guide R={R} x={cx} y={cy} show={!wait} pub={pub} />
            {DECIDE.map((o, i) => {
              const p = optPos(i);
              const blocked = pub && PUB_BLOCKED.has(o.act);
              // v3: something written "Birine" offers sending as the natural choice
              const isDef = typeof u.to === 'string' ? o.act === 'd-share' : !!o.def;
              return <Option key={o.act} o={o} i={i} x={p.x} y={p.y} c={{ x: cx, y: cy }} show={!wait} near={near === i} blocked={blocked} isDef={isDef}
                label={o.act === 'd-keep' && pub ? 'Tut ve bırak' : o.label} sub={o.act === 'd-keep' && pub ? 'Sende kalır, gökyüzünde de' : blocked ? '' : o.sub} onPress={() => act(o.act)} />;
            })}
            <View style={{ position: 'absolute', left: cx - CORE / 2, top: cy - CORE / 2, width: CORE, height: CORE, zIndex: 3 }}>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: -8, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' }, shockStyle]} />
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: -37, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.35)' }, flashStyle]} />
              <GestureDetector gesture={pan}>
                <Animated.View ref={coreRef} accessible accessibilityRole="image" accessibilityLabel="Unsaid’in. Bir seçeneğin üstüne sürükleyebilirsin." style={[{ width: CORE, height: CORE }, coreStyle]}>
                  <Pearl hue={u.hue} size={CORE} still />
                </Animated.View>
              </GestureDetector>
            </View>
            {launch && <Launch x={cx} y={cy} H={H} />}
          </>
        )}
      </View>

      <Fade show={!wait} style={{ position: 'absolute', left: 0, right: 0, bottom: 22 + insets.bottom, alignItems: 'center', gap: 4 }}>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: pub, disabled: !canPub }} aria-checked={pub} disabled={!canPub}
          onPress={() => { void Haptics.selectionAsync().catch(() => {}); ui.set({ dec: { ...(dec?.id === id ? dec : {}), id, pub: !pub } }); }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 8, paddingRight: 16, borderRadius: 999, borderWidth: 1,
            backgroundColor: pub ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)', borderColor: pub ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.1)', opacity: canPub ? 1 : 0.45 }}>
          <Switch on={pub} small />
          <Icon name="globe" size={16} color={pub ? '#fff' : C.ink2} />
          <T style={{ fontSize: 15, fontWeight: '600', color: pub ? '#fff' : C.ink2 }}>Gökyüzüne de bırak</T>
        </Pressable>
        <T style={{ fontSize: 12.5, color: C.ink3 }}>{canPub ? 'Adsız · yalnızca yazı · önce kontrol edilir' : 'Yalnızca yazı bırakılabilir'}</T>
      </Fade>

      {sheet === 'seal' && get(id) && (
        <SealSheet u={get(id)!} now={clock()} onClose={() => { setSheet(null); dx.set(withTiming(0)); dy.set(withTiming(0)); fly.set(withTiming(1)); }}
          onSealed={e => { update(e); setSheet(null); feel('seal'); landHome(e); hud('lock', 'Mühürlendi'); }} />
      )}
      {sheet === 'remind' && get(id) && (
        <RemindSheet u={get(id)!} now={clock()} onClose={() => { setSheet(null); dx.set(withTiming(0)); dy.set(withTiming(0)); fly.set(withTiming(1)); }}
          onSet={e => { update(e); setSheet(null); feel('success'); landHome(e); hud('bell', 'Hatırlatma kuruldu'); }} />
      )}
      {sheet === 'del' && (
        <DeleteSheet onClose={() => { setSheet(null); dx.set(withTiming(0)); dy.set(withTiming(0)); fly.set(withTiming(1)); }}
          onConfirm={() => {
            setSheet(null); gone.current = true;
            feel('release');
            coreRef.current?.measureInWindow((x, y, w, h) => fx.burst('rise', x + w / 2, y + h / 2, { n: 110, w: W * 0.8, h: 360 }));
            fade.set(withTiming(0, { duration: 700 }));
            setTimeout(() => { remove(u.id); ui.set({ dec: null }); router.dismissTo('/'); toast('Unutuldu.', { label: 'Geri al', onPress: () => { if (restore(u.id)) { track('delete_undone'); hud('check', 'Geri geldi'); } } }); }, reduce ? 0 : 700);
          }} />
      )}
    </Animated.View>
  );
}

function tapHaptic() { void Haptics.selectionAsync().catch(() => {}); }

function Fade({ show, delay = 0, style, children }: { show: boolean; delay?: number; style?: object; children: React.ReactNode }) {
  const o = useSharedValue(show ? 1 : 0);
  useEffect(() => { o.set(show ? withDelay(delay, withTiming(1, { duration: 600 })) : 0); }, [show, delay, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

/** the dashed circle the choices sit on, slowly turning */
function Guide({ R, x, y, show, pub }: { R: number; x: number; y: number; show: boolean; pub: boolean }) {
  const reduce = useReducedMotion();
  const spin = useSharedValue(0), o = useSharedValue(show ? 1 : 0);
  useEffect(() => { if (!reduce) spin.set(withRepeat(withTiming(1, { duration: 40000, easing: Easing.linear }), -1, false)); }, [reduce, spin]);
  useEffect(() => { o.set(withTiming(show ? 1 : 0, { duration: 600 })); }, [show, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - R, top: y - R, width: R * 2, height: R * 2, borderRadius: R, borderWidth: 1.5, borderStyle: 'dashed', borderColor: pub ? 'rgba(255,255,255,0.35)' : 'rgba(110,107,125,0.5)' }, st]} />;
}

/** one choice: springs out from the centre along its spoke */
function Option({ o, i, x, y, c, show, near, blocked, isDef, label, sub, onPress }: { o: (typeof DECIDE)[number]; i: number; x: number; y: number; c: { x: number; y: number }; show: boolean; near: boolean; blocked: boolean; isDef: boolean; label: string; sub: string; onPress(): void }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(show && reduce ? 1 : 0);
  useEffect(() => { if (show) p.set(reduce ? 1 : withDelay((0.15 + i * 0.06) * 1000, withTiming(1, { duration: 700, easing: SPRING }))); else p.set(0); }, [show, i, reduce, p]);
  const st = useAnimatedStyle(() => {
    const k = p.get();
    return { opacity: Math.min(1, Math.max(0, k)) * (blocked ? 0.22 : 1), transform: [{ translateX: (1 - k) * (c.x - x) }, { translateY: (1 - k) * (c.y - y) }, { scale: 0.2 + 0.8 * k }] };
  });
  const def = isDef, warn = o.act === 'del', lit = near || def;
  return (
    <Animated.View style={[{ position: 'absolute', left: x - 54, top: y - 36, width: 108, alignItems: 'center', gap: 6 }, st]}>
      <Pressable accessibilityRole="button" accessibilityLabel={sub ? `${label}. ${sub}` : label} accessibilityState={{ disabled: blocked }} disabled={blocked} onPress={onPress} hitSlop={6}
        style={({ pressed }) => ({ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', transform: [{ scale: near ? 1.22 : pressed ? 0.92 : 1 }] })}>
        {def && <View style={{ position: 'absolute', width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(255,255,255,0.06)' }} />}
        <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: lit ? C.white : C.fill2 }}>
          <Icon name={o.icon} size={20} color={lit ? C.onWhite : warn ? '#FF9A9A' : '#fff'} />
        </View>
      </Pressable>
      <View style={{ alignItems: 'center', gap: 1 }}>
        <T style={{ fontSize: 13, fontWeight: '600', color: lit ? '#fff' : C.ink }} numberOfLines={1}>{label}</T>
        {!!sub && <T style={{ fontSize: 11, lineHeight: 14, color: C.ink3, textAlign: 'center' }} numberOfLines={2}>{sub}</T>}
      </View>
    </Animated.View>
  );
}

/** "Gökyüzüne bırakıldı": a small star squats, then shoots up out of the screen */
function Launch({ x, y, H }: { x: number; y: number; H: number }) {
  const a = useSharedValue(0), b = useSharedValue(0);
  useEffect(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    a.set(withSequence(withTiming(1.14, { duration: 315, easing: SPRING }), withTiming(1, { duration: 385, easing: SPRING })));
    b.set(withDelay(260, withTiming(1, { duration: 1050, easing: Easing.bezier(0.55, 0, 0.75, 0.2) })));
  }, [a, b]);
  const st = useAnimatedStyle(() => {
    const k = b.get(), squat = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
    return {
      opacity: k < 0.2 ? Math.min(1, a.get() / 1.14) : 1 - (k - 0.2) / 0.8,
      transform: [{ translateY: k < 0.2 ? 16 * (k / 0.2) : 16 - (k - 0.2) / 0.8 * (H * 1.1 + 16) }, { scaleX: a.get() * (k < 0.2 ? 1 + 0.05 * squat : 1.05 - 0.7 * (k - 0.2) / 0.8) }, { scaleY: a.get() * (k < 0.2 ? 1 - 0.08 * squat : 0.92 - 0.32 * (k - 0.2) / 0.8) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 35, top: y - 35, zIndex: 10 }, st]}>
      <Pearl hue={3} size={70} still />
    </Animated.View>
  );
}
