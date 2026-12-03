import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { IconBtn, T, tick } from './kit';
import { C } from './theme';
import { Portal } from './Portal';
import { SPRING } from './motion';

/** v3's bottom sheet: dimmed, slightly blurred backdrop; dark panel with a grabber. Tap outside to close. */
export function Sheet({ children, onClose, label }: { children: ReactNode; onClose(): void; label: string }) {
  const insets = useSafeAreaInsets();
  return (
    <Portal>
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: 'flex-end' }]} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
        <BlurView intensity={12} tint="dark" style={StyleSheet.absoluteFill} />
        <Pressable accessibilityLabel="Kapat" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
      </Animated.View>
      <Animated.View accessibilityLabel={label} entering={SlideInDown.duration(500).easing(SPRING)} exiting={SlideOutDown.duration(220)}
        style={{ maxHeight: '92%', backgroundColor: '#0C0C13', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: C.hair }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'center', marginTop: 12, marginBottom: 12 }} />
        <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </Animated.View>
    </View>
    </Portal>
  );
}

export function SheetHead({ title, sub, onClose }: { title: string; sub?: string; onClose(): void }) {
  return (
    <View style={{ marginBottom: sub ? 0 : 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <T accessibilityRole="header" style={{ flex: 1, fontSize: 20, fontWeight: '600', letterSpacing: -0.2, paddingTop: 8 }}>{title}</T>
        {/* no negative top margin: inside the sheet's scroll it was clipped */}
        <IconBtn name="close" label="Kapat" onPress={onClose} style={{ marginRight: -4 }} />
      </View>
      {!!sub && <T style={{ fontSize: 14, color: C.ink2, marginTop: 4, marginBottom: 14 }}>{sub}</T>}
    </View>
  );
}

/** a vertical radio list: v3's ".sheet .picks" */
export function Picks<K extends string>({ value, options, onChange, label }: { value: K; options: [K, string][]; onChange(k: K): void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 8 }}>
      {options.map(([k, l]) => {
        const on = k === value;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(k); }}
            style={({ pressed }) => ({ minHeight: 50, borderRadius: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: on ? C.fill2 : C.fill1, borderWidth: on ? 1 : 0, borderColor: 'rgba(255,255,255,0.3)', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: on ? 5 : 1.5, borderColor: on ? '#fff' : 'rgba(255,255,255,0.35)' }} />
            <T style={{ fontSize: 15, fontWeight: '500', color: on ? '#fff' : C.ink }}>{l}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Check({ on, onChange, children }: { on: boolean; onChange(v: boolean): void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(!on); }}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 14, backgroundColor: C.fill1 }}>
      <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: on ? 0 : 1.5, borderColor: 'rgba(255,255,255,0.4)', backgroundColor: on ? '#fff' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on && <Icon name="check" size={16} color={C.onWhite} stroke={2.4} />}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>{children}</View>
    </Pressable>
  );
}

/** iOS-style switch with v3's colours (white when on). `small` is the 0.72 one on the decision screen. */
export function Switch({ on, small }: { on: boolean; small?: boolean }) {
  const x = useSharedValue(on ? 20 : 0);
  useEffect(() => { x.set(withTiming(on ? 20 : 0, { duration: 300, easing: SPRING })); }, [on, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const s = small ? 0.72 : 1;
  return (
    <View style={{ width: 51 * s, height: 31 * s }}>
      <View style={{ width: 51, height: 31, borderRadius: 16, backgroundColor: on ? '#fff' : C.fill2, transform: [{ scale: s }], transformOrigin: 'left top' }}>
        <Animated.View style={[{ position: 'absolute', top: 2, left: 2, width: 27, height: 27, borderRadius: 14, backgroundColor: on ? C.onWhite : '#fff' }, knob]} />
      </View>
    </View>
  );
}

/**
 * Press-and-hold to confirm (v3's ".hold"): fills left to right over 1.05 s with small ticks,
 * then fires. Letting go early nudges and does nothing.
 */
export function HoldButton({ label, icon, onDone, danger }: { label: string; icon?: IconName; onDone(): void; danger?: boolean }) {
  const reduce = useReducedMotion();
  const fill = useSharedValue(0), press = useSharedValue(1), nudge = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), ticks = useRef<ReturnType<typeof setInterval> | null>(null);
  const [fired, setFired] = useState(false);
  const stop = () => { if (timer.current) clearTimeout(timer.current); if (ticks.current) clearInterval(ticks.current); timer.current = null; ticks.current = null; };
  useEffect(() => stop, []);
  const down = () => {
    if (fired) return;
    void Haptics.selectionAsync().catch(() => {});
    press.set(withTiming(0.97, { duration: 300, easing: SPRING }));
    fill.set(withTiming(1, { duration: 1050, easing: Easing.linear }));
    ticks.current = setInterval(() => { void Haptics.selectionAsync().catch(() => {}); }, 200);
    timer.current = setTimeout(() => {
      stop(); setFired(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      press.set(withSequence(withTiming(1.04, { duration: 200, easing: SPRING }), withTiming(1, { duration: 300, easing: SPRING })));
      onDone();
    }, 1050);
  };
  const up = () => {
    if (!timer.current) return;
    stop(); press.set(withTiming(1, { duration: 300, easing: SPRING })); fill.set(withTiming(0, { duration: 250, easing: Easing.out(Easing.ease) }));
    if (!reduce) nudge.set(withSequence(withTiming(-6, { duration: 70 }), withTiming(6, { duration: 70 }), withTiming(-3, { duration: 70 }), withTiming(0, { duration: 70 })));
  };
  const box = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }, { translateX: nudge.get() }] }));
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  const bg = danger ? 'rgba(255,92,92,0.14)' : C.white, fg = danger ? '#FF9A9A' : C.onWhite;
  return (
    <Animated.View style={box}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Onaylamak için basılı tut" onPressIn={down} onPressOut={up}
        onAccessibilityTap={() => { if (!fired) { setFired(true); onDone(); } }}
        style={{ minHeight: 50, borderRadius: 14, backgroundColor: bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: danger ? 'rgba(255,92,92,0.22)' : 'rgba(11,11,18,0.14)', transformOrigin: 'left' }, bar]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <T style={{ fontSize: 15, fontWeight: '600', color: fg }}>{label}</T>
        </View>
      </Pressable>
    </Animated.View>
  );
}
