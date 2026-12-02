import { Pressable, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { C, R } from './theme';

export function Btn({ title, kind = 'primary', onPress, disabled, style }: { title: string; kind?: 'primary' | 'ghost' | 'danger'; onPress?: PressableProps['onPress']; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = kind === 'primary' ? C.white : 'rgba(255,255,255,0.06)';
  const fg = kind === 'primary' ? '#0B0B12' : kind === 'danger' ? C.danger : C.ink;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={e => { void Haptics.selectionAsync().catch(() => {}); onPress?.(e); }}
      style={({ pressed }) => [{ minHeight: 50, paddingHorizontal: 20, borderRadius: R.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.75 : 1, borderWidth: kind === 'primary' ? 0 : 1, borderColor: C.line }, style]}>
      <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Title({ children }: { children: string }) {
  return <Text style={{ color: C.ink, fontSize: 32, fontWeight: '300', letterSpacing: -0.5 }}>{children}</Text>;
}

export function Muted({ children }: { children: string }) {
  return <Text style={{ color: C.ink3, fontSize: 14 }}>{children}</Text>;
}

/** A soft point of light: the visual unit of the app. */
export function Star({ size = 10, glow = 18, color = C.white }: { size?: number; glow?: number; color?: string }) {
  return (
    <View style={{ width: size + glow * 2, height: size + glow * 2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size + glow * 2, height: size + glow * 2, borderRadius: 999, backgroundColor: 'rgba(205,194,255,0.10)' }} />
      <View style={{ position: 'absolute', width: size + glow, height: size + glow, borderRadius: 999, backgroundColor: 'rgba(255,240,220,0.18)' }} />
      <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: color, shadowColor: '#fff', shadowOpacity: 0.9, shadowRadius: 8 }} />
    </View>
  );
}
