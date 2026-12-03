import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useStore } from '../state/store';
import { track } from '../net/usage';
import { hash } from '../domain/rules.ts';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/iconPaths';
import { Btn, Chip, IconBtn, T, tick } from '../ui/kit';
import { EASE, SPRING } from '../ui/motion';
import { Pearl } from '../ui/Pearl';
import { HoldButton } from '../ui/Sheet';
import { feel } from '../ui/feel';
import { useNoGalaxy } from '../ui/sky/SkyContext';
import { C } from '../ui/theme';

/** v3's walkthrough: the whole loop in four beats, each shown with the app's own pieces. */
const STEPS = [
  { t: 'Yaz.', s: 'Söyleyemediğin her şey için.' },
  { t: 'Sonra karar ver.', s: 'Gizli tut, mühürle, birine gönder ya da unut.' },
  { t: 'Mühürle.', s: 'Zamanı gelene kadar sen bile açamazsın.' },
  { t: 'Ya da göğe bırak.', s: 'Adın görünmez. Beğeni yok, sayı yok.' },
  { t: 'unsaid.', s: 'Anlaşılmak için bir yer, duyulmak için değil.' },
];

export default function Onboarding() {
  useNoGalaxy();
  const { setApp } = useStore();
  useEffect(() => { track('onboarding_start'); }, []);
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const last = i === STEPS.length - 1;
  const out = useSharedValue(0), dir = useSharedValue(1);

  // v3: the scene and text slide away (.22 s), then the next ones come in
  const go = (n: number, d: number) => {
    if (reduce) { setI(n); return; }
    dir.set(d); out.set(withTiming(1, { duration: 220, easing: Easing.in(Easing.ease) }));
    setTimeout(() => { setI(n); out.set(0); }, 200);
  };
  const leaving = useAnimatedStyle(() => ({ opacity: 1 - out.get(), transform: [{ translateX: -dir.get() * 40 * out.get() }, { scale: 1 - 0.04 * out.get() }] }));
  const done = () => { track('onboarding_done'); setApp(a => ({ ...a, onboarded: true })); router.replace('/'); };

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', gap: 6, paddingTop: 12, paddingHorizontal: 16 }} accessibilityElementsHidden>
        {STEPS.map((_, k) => <ProgBar key={k} state={k < i ? 'done' : k === i ? 'on' : 'off'} />)}
      </View>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {i ? <IconBtn name="back" label="Geri" onPress={() => go(i - 1, -1)} style={{ backgroundColor: 'transparent' }} /> : <View style={{ width: 44 }} />}
        {!last ? (
          <Pressable accessibilityRole="button" onPress={() => { tick(); go(STEPS.length - 1, 1); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
            <T style={{ fontSize: 16, fontWeight: '600' }}>Geç</T>
          </Pressable>
        ) : <View style={{ width: 44 }} />}
      </View>
      <Animated.View style={[{ flex: 1 }, leaving]}>
        <View style={{ flex: 1 }} />
        <View key={`s${i}`} style={{ height: 340, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <SceneIn>{i === 0 ? <SceneWrite /> : i === 1 ? <SceneDecide /> : i === 2 ? <SceneSeal /> : i === 3 ? <SceneSky /> : <SceneEnd />}</SceneIn>
        </View>
        <TextIn key={`t${i}`}>
          {last ? <T style={{ fontSize: 48, fontWeight: '300', letterSpacing: 7.7 }}>unsaid.</T> : <T accessibilityRole="header" style={{ fontSize: 38, lineHeight: 40, fontWeight: '500', letterSpacing: -0.8, textAlign: 'center' }}>{STEPS[i].t}</T>}
          <T style={{ fontSize: 17, lineHeight: 24, color: C.ink2, textAlign: 'center', maxWidth: 260 }}>{STEPS[i].s}</T>
        </TextIn>
        <View style={{ flex: 1 }} />
      </Animated.View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 + insets.bottom, gap: 12, alignItems: 'stretch' }}>
        {last ? (
          <>
            <HoldButton label="Başlamak için basılı tut" icon="arrow" onDone={() => { feel('open'); done(); }} />
            <T style={{ fontSize: 13, color: C.ink3, textAlign: 'center' }}>Her şey bu cihazda kalır</T>
          </>
        ) : (
          <Btn title="Devam" onPress={() => go(i + 1, 1)} style={{ flexDirection: 'row-reverse' }} icon="arrow" />
        )}
      </View>
    </View>
  );
}

function ProgBar({ state }: { state: 'done' | 'on' | 'off' }) {
  const p = useSharedValue(state === 'done' ? 1 : 0);
  useEffect(() => { if (state === 'on') { p.set(0); p.set(withTiming(1, { duration: 600, easing: EASE })); } else p.set(state === 'done' ? 1 : 0); }, [state, p]);
  const st = useAnimatedStyle(() => ({ transform: [{ scaleX: p.get() }] }));
  return (
    <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(238,236,246,0.14)', overflow: 'hidden' }}>
      <Animated.View style={[{ flex: 1, backgroundColor: C.ink, transformOrigin: 'left' }, st]} />
    </View>
  );
}
function SceneIn({ children }: { children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(1, { duration: 600, easing: EASE })); }, [p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ scale: 0.94 + 0.06 * p.get() }] }));
  return <Animated.View style={[{ width: 330, height: 300 }, st]}>{children}</Animated.View>;
}
function TextIn({ children }: { children: React.ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withTiming(1, { duration: 550, easing: EASE })); }, [p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 14 }] }));
  return <Animated.View style={[{ alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 }, st]}>{children}</Animated.View>;
}
/** soft landing curve, safe to run on the animation thread (plain math only) */
function easeOut(x: number) { 'worklet'; return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3); }

/** a looping clock 0 → 1 */
function useLoop(ms: number) {
  const reduce = useReducedMotion();
  const t = useSharedValue(reduce ? 0.8 : 0);
  useEffect(() => { if (!reduce) t.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false)); }, [ms, reduce, t]);
  return t;
}

/* 1 · Yaz: the words type themselves, gather, and become a star (5 s loop) */
function SceneWrite() {
  const t = useLoop(5000);
  const [w, setW] = useState(0);
  const words = useAnimatedStyle(() => {
    const k = t.get();
    const typed = Math.floor(Math.min(1, k / 0.38) * 22) / 22;
    const g = k < 0.5 ? 0 : Math.min(1, (k - 0.5) / 0.14);
    return { width: w * typed + 2, opacity: 1 - g, transform: [{ scale: 1 - 0.8 * easeOut(g) }] };
  });
  const pearl = useAnimatedStyle(() => {
    const k = t.get();
    const op = k < 0.54 ? 0 : k < 0.66 ? (k - 0.54) / 0.12 : k < 0.94 ? 1 : 1 - (k - 0.94) / 0.06;
    const sc = k < 0.54 ? 0.1 : k < 0.66 ? interpolate(k, [0.54, 0.66], [0.1, 1.08]) : k < 0.74 ? interpolate(k, [0.66, 0.74], [1.08, 1]) : k < 0.94 ? 1 : interpolate(k, [0.94, 1], [1, 0.9]);
    return { opacity: op, transform: [{ scale: sc }] };
  });
  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: '46%', alignItems: 'center' }}>
        <Animated.View style={[{ overflow: 'hidden', borderRightWidth: 2, borderRightColor: C.accent, height: 32 }, words]}>
          <T onLayout={e => setW(e.nativeEvent.layout.width)} numberOfLines={1} style={{ position: 'absolute', left: 0, fontSize: 24, fontWeight: '500', letterSpacing: -0.36, width: 300 }}>Babama hiç söylemedim</T>
        </Animated.View>
      </View>
      <Animated.View style={[{ position: 'absolute', left: 165 - 60, top: 150 - 60 }, pearl]}><Pearl hue={0} size={120} still /></Animated.View>
    </View>
  );
}

/* 2 · Karar: six choices spring out around the star */
const OPTS: { icon: IconName; label: string; def?: boolean }[] = [
  { icon: 'lock', label: 'Gizli tut', def: true }, { icon: 'clock', label: 'Mühürle' }, { icon: 'send', label: 'Birine gönder' },
  { icon: 'bell', label: 'Hatırlat' }, { icon: 'edit', label: 'Taslak kalsın' }, { icon: 'wind', label: 'Unut' },
];
function SceneDecide() {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: 165 - 48, top: 150 - 48 }}><Pearl hue={0} size={96} still /></View>
      {OPTS.map((o, k) => <Spoke key={k} o={o} k={k} />)}
    </View>
  );
}
function Spoke({ o, k }: { o: (typeof OPTS)[number]; k: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.set(withDelay((0.25 + k * 0.09) * 1000, withTiming(1, { duration: 700, easing: SPRING }))); }, [k, p]);
  const a = ((-90 + k * 60) * Math.PI) / 180;
  const st = useAnimatedStyle(() => { const r = 10 + 102 * p.get(); return { opacity: Math.min(1, Math.max(0, p.get())), transform: [{ translateX: Math.cos(a) * r }, { translateY: Math.sin(a) * r }, { scale: 0.4 + 0.6 * p.get() }] }; });
  return (
    <Animated.View style={[{ position: 'absolute', left: 165 - 55, top: 150 - 23, width: 110, alignItems: 'center', gap: 5 }, st]}>
      <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: o.def ? C.white : C.fill2 }}>
        <Icon name={o.icon} size={18} color={o.def ? C.onWhite : o.icon === 'wind' ? '#FF9A9A' : '#fff'} />
      </View>
      <T numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: C.ink2 }}>{o.label}</T>
    </Animated.View>
  );
}

/* 3 · Mühürle: the ring fills over 30 days (4.5 s loop) */
const ACircle = Animated.createAnimatedComponent(Circle);
function SceneSeal() {
  const t = useLoop(4500);
  const L = 2 * Math.PI * 92;
  const props = useAnimatedProps(() => { const k = t.get(); const f = k < 0.8 ? easeOut(k / 0.8) : 1; return { strokeDashoffset: L * (1 - f) }; });
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Svg width={220} height={220} viewBox="0 0 200 200" style={{ position: 'absolute', left: 55, top: 40, transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={100} cy={100} r={92} fill="none" stroke={C.line} strokeWidth={2} />
        <ACircle cx={100} cy={100} r={92} fill="none" stroke={C.accent} strokeWidth={3} strokeLinecap="round" strokeDasharray={[L, L]} animatedProps={props} />
      </Svg>
      <View style={{ position: 'absolute', left: 165 - 62, top: 150 - 62 }}><Pearl hue={0} size={124} sealed /></View>
      <View style={{ position: 'absolute', bottom: -4 }}><Chip icon="clock" label="30 gün" /></View>
    </View>
  );
}

/* 4 · Gökyüzü: a field of quiet lights; one rises and is understood (5.5 s loop) */
function SceneSky() {
  const t = useLoop(5500);
  const rise = useAnimatedStyle(() => {
    const k = t.get(), m = k < 0.48 ? easeOut(k / 0.48) : 1;
    return { opacity: Math.min(1, k / 0.12), transform: [{ translateY: 250 - 154 * m }, { scale: 0.8 + 0.2 * m }] };
  });
  const halo = useAnimatedStyle(() => {
    const k = t.get(); const op = k < 0.55 ? 0 : k < 0.68 ? (k - 0.55) / 0.13 : k < 0.92 ? 1 : 1 - (k - 0.92) / 0.08;
    return { opacity: op, transform: [{ scale: k < 0.68 ? 0.6 + 0.4 * Math.max(0, (k - 0.55) / 0.13) : 1 }] };
  });
  const press = useAnimatedStyle(() => { const k = t.get(); const s = k < 0.5 ? 1 : k < 0.55 ? 1 - 0.08 * ((k - 0.5) / 0.05) : k < 0.62 ? 0.92 + 0.08 * ((k - 0.55) / 0.07) : 1; return { transform: [{ scale: s }] }; });
  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 70 }}>
        {Array.from({ length: 26 }, (_, k) => <Mote key={k} k={k} t={t} />)}
      </View>
      <Animated.View style={[{ position: 'absolute', left: 165 - 23, top: 0, width: 46, height: 46 }, rise]}>
        <Animated.View style={[{ position: 'absolute', inset: -26, borderRadius: 60, backgroundColor: 'rgba(255,213,138,0.35)' }, halo]} />
        <Pearl hue={3} size={46} still />
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        <Animated.View style={[{ minHeight: 42, paddingHorizontal: 16, borderRadius: 10, backgroundColor: 'rgba(255,214,150,0.16)', flexDirection: 'row', alignItems: 'center', gap: 6 }, press]}>
          <Icon name="sun" size={14} color="#FFE2B3" /><T style={{ fontSize: 14, fontWeight: '500', color: '#FFE2B3' }}>Anlıyorum</T>
        </Animated.View>
        <View style={{ minHeight: 42, paddingHorizontal: 16, borderRadius: 10, backgroundColor: C.fill1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="twin" size={14} color={C.ink2} /><T style={{ fontSize: 14, fontWeight: '500', color: C.ink2 }}>Bende de</T>
        </View>
      </View>
    </View>
  );
}
function Mote({ k, t }: { k: number; t: SharedValue<number> }) {
  const hh = hash('ob' + k), s = (5 + (hh % 9)) * 0.35, ph = (hh % 40) / 40;
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin((t.get() * 5.5 / 4 + ph) * Math.PI * 2) * 3 }] }));
  return <Animated.View style={[{ position: 'absolute', left: `${4 + (hh % 92)}%`, top: `${3 + ((hh >>> 7) % 60)}%`, width: s, height: s, borderRadius: s, backgroundColor: '#fff', opacity: 0.75, shadowColor: '#C8BEFF', shadowOpacity: 0.9, shadowRadius: 6 }, st]} />;
}

/* 5 · unsaid.: one star, breathing */
function SceneEnd() {
  const reduce = useReducedMotion();
  const b = useSharedValue(0);
  useEffect(() => { if (!reduce) b.set(withRepeat(withSequence(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }), withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.ease) })), -1, false)); }, [reduce, b]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.08 * b.get() }] }));
  return <Animated.View style={[{ position: 'absolute', left: 165 - 75, top: 150 - 75 }, st]}><Pearl hue={0} size={150} still /></Animated.View>;
}
