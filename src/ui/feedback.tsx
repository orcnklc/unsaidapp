import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SPRING } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { PATHS, type IconName } from './iconPaths';
import { T } from './kit';
import { C } from './theme';

/** v3's two kinds of answer: a HUD in the middle for a done thing, a toast at the bottom for a note. */
type Feedback = { hud(icon: IconName, text: string): void; toast(msg: string): void };
const Ctx = createContext<Feedback>({ hud: () => {}, toast: () => {} });
export const useFeedback = () => useContext(Ctx);

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [h, setH] = useState<{ k: number; icon: IconName; text: string } | null>(null);
  const [t, setT] = useState<{ k: number; msg: string } | null>(null);
  const ht = useRef<ReturnType<typeof setTimeout> | null>(null), tt = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hud = useCallback((icon: IconName, text: string) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (ht.current) clearTimeout(ht.current);
    setH({ k: Date.now(), icon, text }); ht.current = setTimeout(() => setH(null), 1650);
  }, []);
  const toast = useCallback((msg: string) => {
    if (tt.current) clearTimeout(tt.current);
    setT({ k: Date.now(), msg }); tt.current = setTimeout(() => setT(null), 3000);
  }, []);
  const v = useMemo(() => ({ hud, toast }), [hud, toast]);
  return (
    <Ctx.Provider value={v}>
      {children}
      {h && <Hud key={h.k} icon={h.icon} text={h.text} />}
      {t && <Toast key={t.k} msg={t.msg} />}
    </Ctx.Provider>
  );
}

function Hud({ icon, text }: { icon: IconName; text: string }) {
  const reduce = useReducedMotion();
  const dash = useSharedValue(reduce ? 0 : 70);
  const a = useSharedValue(reduce ? 1 : 0), out = useSharedValue(0), ic = useSharedValue(reduce ? 1 : 0.4);
  useEffect(() => {
    if (reduce) return;
    // v3 hud 1.6s: 0–12% grows in from .75, holds until 78%, then fades and lifts slightly
    a.set(withTiming(1, { duration: 192, easing: SPRING }));
    out.set(withDelay(1248, withTiming(1, { duration: 352, easing: SPRING })));
    ic.set(withTiming(1, { duration: 600, easing: SPRING }));
    dash.set(withDelay(180, withTiming(0, { duration: 550, easing: Easing.out(Easing.ease) })));
  }, [reduce, dash, a, out, ic]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: dash.get() }));
  const box = useAnimatedStyle(() => ({ opacity: Math.min(1, a.get()) * (1 - out.get()), transform: [{ translateY: -out.get() * 8 }, { scale: (0.75 + 0.25 * a.get()) * (1 - 0.03 * out.get()) }] }));
  const icon2 = useAnimatedStyle(() => ({ transform: [{ scale: ic.get() }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', top: '44%' }]}>
      <Animated.View accessibilityRole="alert" accessibilityLabel={text}
        style={[box, { marginTop: -70, minWidth: 140, alignItems: 'center', gap: 12, paddingTop: 20, paddingHorizontal: 22, paddingBottom: 16, borderRadius: 20, backgroundColor: 'rgba(16,16,24,0.9)', borderWidth: 1, borderColor: C.hair }]}>
        <Animated.View style={[{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }, icon2]}>
          <Svg width={28} height={28} viewBox="0 0 24 24">
            <AnimatedPath d={PATHS[icon]} fill="none" stroke={C.onWhite} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[70, 70]} animatedProps={props} />
          </Svg>
        </Animated.View>
        <T style={{ fontSize: 15, fontWeight: '600' }}>{text}</T>
      </Animated.View>
    </View>
  );
}

function Toast({ msg }: { msg: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 112 + insets.bottom, alignItems: 'center' }}>
      <Animated.View accessibilityRole="alert" accessibilityLabel={msg} entering={FadeIn.duration(250)} exiting={FadeOut.duration(250)}
        style={{ borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: 'rgba(24,24,34,0.92)', borderWidth: 1, borderColor: C.hair }}>
        <T style={{ fontSize: 13.5, fontWeight: '500', color: '#fff' }}>{msg}</T>
      </Animated.View>
    </View>
  );
}
