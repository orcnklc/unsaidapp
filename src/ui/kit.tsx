import { useEffect } from 'react';
import { Pressable, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { C, F, R } from './theme';
import { feel } from './feel';

const weightFont: Record<string, string> = { '300': F.light, '400': F.regular, normal: F.regular, '500': F.medium, '600': F.semibold, '700': F.bold, bold: F.bold };

/** Text in Manrope; fontWeight picks the matching face. */
export function T({ style, ...p }: TextProps) {
  const flat = (Array.isArray(style) ? Object.assign({}, ...style.flat(9).filter(Boolean)) : style || {}) as TextStyle;
  const fam = weightFont[String(flat.fontWeight ?? '400')] ?? F.regular;
  return <Text {...p} style={[{ color: C.ink, fontSize: 17, fontFamily: fam }, flat, { fontFamily: fam, fontWeight: undefined }]} />;
}

/** v3's feel('tick'): a soft click and a light touch on every button */
export const tick = () => feel('tick');

export function Btn({ title, kind = 'primary', icon, iconRight, onPress, disabled, style }: { title: string; kind?: 'primary' | 'secondary' | 'danger'; icon?: IconName; iconRight?: IconName; onPress?: PressableProps['onPress']; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = kind === 'primary' ? C.white : kind === 'danger' ? 'rgba(255,92,92,0.14)' : C.fill1;
  const fg = kind === 'primary' ? C.onWhite : kind === 'danger' ? '#FF9A9A' : C.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={e => { tick(); onPress?.(e); }}
      style={({ pressed }) => [{ minHeight: 50, paddingHorizontal: 20, borderRadius: R.btn, backgroundColor: bg, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.32 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {icon && <Icon name={icon} size={18} color={fg} />}
      <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flexShrink: 1, color: fg, fontSize: 15, fontWeight: '600' }}>{title}</T>
      {iconRight && <Icon name={iconRight} size={18} color={fg} />}
    </Pressable>
  );
}

export function IconBtn({ name, label, onPress, style }: { name: IconName; label: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress?.(); }} hitSlop={4}
      style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] }, style]}>
      <Icon name={name} size={20} />
    </Pressable>
  );
}

/** Two-way switch from the home header (Evren | Liste). */
export function Seg<K extends string>({ value, options, onChange, label, full }: { value: K; options: { k: K; label: string; icon?: IconName }[]; onChange: (k: K) => void; label: string; full?: boolean }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: C.fill1, borderRadius: 11, padding: 3, alignSelf: full ? 'stretch' : 'flex-start' }}>
      {options.map(o => {
        const on = o.k === value;
        return (
          <Pressable key={o.k} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { if (!on) { tick(); onChange(o.k); } }}
            style={{ minHeight: 30, paddingHorizontal: 12, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flex: full ? 1 : undefined, backgroundColor: on ? C.fill3 : 'transparent' }}>
            {o.icon && <Icon name={o.icon} size={16} color={on ? '#fff' : C.ink2} />}
            <T style={{ fontSize: 13, fontWeight: '500', color: on ? '#fff' : C.ink2 }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Title({ children }: { children: string }) {
  return <T style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.6 }}>{children}</T>;
}

export function Muted({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return <T style={[{ color: C.ink3, fontSize: 14 }, style]}>{children}</T>;
}

/** A soft point of light: the visual unit of the app. */
export function Star({ size = 10, glow = 18, color = '#fff' }: { size?: number; glow?: number; color?: string }) {
  return (
    <View style={{ width: size + glow * 2, height: size + glow * 2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size + glow * 2, height: size + glow * 2, borderRadius: 999, backgroundColor: 'rgba(205,194,255,0.10)' }} />
      <View style={{ position: 'absolute', width: size + glow, height: size + glow, borderRadius: 999, backgroundColor: 'rgba(255,240,220,0.18)' }} />
      <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: color, shadowColor: '#fff', shadowOpacity: 0.9, shadowRadius: 8 }} />
    </View>
  );
}

/** Spins forever (or stays put when the phone asks for less motion). */
export function useSpin(durationMs: number) {
  const still = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => { if (!still) v.value = withRepeat(withTiming(1, { duration: durationMs, easing: Easing.linear }), -1, false); }, [still, durationMs, v]);
  return v;
}

/** v3's empty state: tiny stars on slow orbits around one breathing, glowing +. */
export function Void({ onPress, hideButton }: { onPress: () => void; hideButton?: boolean }) {
  const still = useReducedMotion();
  const b = useSharedValue(0);
  useEffect(() => { if (!still) b.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true); }, [still, b]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + b.value * 0.12 }], opacity: 0.25 - b.value * 0.1 }));
  return (
    <View style={{ width: 236, height: 236, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
      <Orbiter radius={58} dur={26000} from={0} size={15} />
      <Orbiter radius={88} dur={34000} from={97} size={11} />
      <Orbiter radius={118} dur={46000} from={194} size={8} />
      {!hideButton && <Animated.View style={[{ position: 'absolute', width: 92, height: 92, borderRadius: 46, backgroundColor: 'rgba(200,190,255,0.35)' }, halo]} />}
      {!hideButton && <Pressable accessibilityRole="button" accessibilityLabel="Yazmaya başla" onPress={() => { tick(); onPress(); }}
        style={({ pressed }) => ({ width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }], shadowColor: '#C8BEFF', shadowOpacity: 0.5, shadowRadius: 20 })}>
        <Icon name="plus" size={28} color={C.onWhite} stroke={2} />
      </Pressable>}
    </View>
  );
}

function Orbiter({ radius, dur, from, size }: { radius: number; dur: number; from: number; size: number }) {
  const v = useSpin(dur);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${from + v.value * 360}deg` }] }));
  const d = size * 0.35;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 0, height: 0 }, st]}>
      <View style={{ position: 'absolute', left: -d / 2, top: -radius - d / 2, width: d, height: d, borderRadius: d, backgroundColor: '#fff', shadowColor: '#C8BEFF', shadowOpacity: 0.9, shadowRadius: 6 }} />
    </Animated.View>
  );
}

type ChipTone = 'default' | 'lav' | 'sand' | 'sage' | 'slate' | 'dashed';
// v3's space edition paints every chip the same quiet grey (".chip{background:var(--fill-1)!important;color:var(--ink-2)!important}");
// the tones are kept so the meaning stays in the code.
const GREY = { bg: C.fill1, fg: C.ink2 };
const CHIP: Record<ChipTone, { bg: string; fg: string }> = { default: GREY, lav: GREY, sand: GREY, sage: GREY, slate: GREY, dashed: { bg: 'transparent', fg: C.ink2 } };
/** v3's small label chip (status, counts). */
export function Chip({ label, icon, tone = 'default', center }: { label: string; icon?: IconName; tone?: ChipTone; center?: boolean }) {
  const t = CHIP[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24, paddingHorizontal: 9, borderRadius: 7, backgroundColor: t.bg, borderWidth: tone === 'dashed' ? 1 : 0, borderColor: C.hair, alignSelf: center ? 'center' : 'flex-start' }}>
      {icon && <Icon name={icon} size={12} color={t.fg} />}
      <T style={{ fontSize: 11.5, fontWeight: '600', letterSpacing: 0.23, color: t.fg }}>{label}</T>
    </View>
  );
}

/** small caps label above a section (ZAMAN ÇİZGİSİ) */
export function Eyebrow({ children }: { children: string }) {
  return <T style={{ fontSize: 11.5, letterSpacing: 2.5, color: C.ink3, fontWeight: '600' }}>{children}</T>;
}

/** a row in a sheet's option list (v3 ".opt") */
export function Opt({ icon, title, danger, onPress, last }: { icon: IconName; title: string; danger?: boolean; onPress(): void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10, paddingHorizontal: 2, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.hair, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={danger ? C.danger : '#fff'} />
      </View>
      <T style={{ flex: 1, fontSize: 15, fontWeight: '500', color: danger ? C.danger : C.ink }}>{title}</T>
    </Pressable>
  );
}
