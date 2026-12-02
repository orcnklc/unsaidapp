import type { ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { T, tick } from './kit';
import { C, F } from './theme';

/** v3's ".form": a column of fields 22 apart */
export function Form({ children }: { children: ReactNode }) {
  return <View style={{ gap: 22, paddingTop: 8, paddingBottom: 28 }}>{children}</View>;
}
export function Field({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      {!!label && <T style={{ fontSize: 14, fontWeight: '600', color: C.ink2 }}>{label}</T>}
      {children}
    </View>
  );
}
export function SubLabel({ children }: { children: string }) {
  return <T style={{ marginTop: 10, fontSize: 13, color: C.ink2 }}>{children}</T>;
}

/** ".radio": a whole-row choice with a round dot */
export function Radio({ on, title, sub, icon, disabled, onPress }: { on: boolean; title: string; sub?: string; icon?: IconName; disabled?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} aria-checked={on} disabled={disabled} onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: C.fill1, borderWidth: 1, borderColor: on ? 'rgba(255,255,255,0.35)' : 'transparent', opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' }}>
        {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 1, shadowRadius: 4 }} />}
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon && <Icon name={icon} size={15} />}
          <T style={{ fontSize: 17, fontWeight: '500' }}>{title}</T>
        </View>
        {!!sub && <T style={{ fontSize: 12.5, color: C.ink3, marginTop: 2 }}>{sub}</T>}
      </View>
    </Pressable>
  );
}

/** ".whencard": two big choices side by side */
export function WhenCard({ on, title, sub, onPress }: { on: boolean; title: string; sub: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flex: 1, minHeight: 96, gap: 4, padding: 14, borderRadius: 20, borderWidth: 1.5, borderColor: on ? C.ink : C.line, backgroundColor: on ? 'rgba(244,242,248,0.06)' : C.fill1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <T style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.17 }}>{title}</T>
      <T style={{ fontSize: 13, lineHeight: 17.5, color: C.ink2 }}>{sub}</T>
    </Pressable>
  );
}

/** ".picks": small pills in a wrapping row */
export function PickRow<K extends string>({ value, options, onChange, label }: { value: K; options: [K, string][]; onChange(k: K): void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([k, l]) => {
        const on = k === value;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tick(); onChange(k); }}
            style={({ pressed }) => ({ minHeight: 32, paddingHorizontal: 14, borderRadius: 9, justifyContent: 'center', backgroundColor: on ? C.white : C.fill1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <T style={{ fontSize: 13, fontWeight: '500', color: on ? C.onWhite : C.ink2 }}>{l}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Input(p: TextInputProps) {
  return (
    <TextInput placeholderTextColor={C.ink3} autoCorrect={false} {...p}
      style={[{ minHeight: 52, borderRadius: 12, paddingHorizontal: 16, backgroundColor: C.fill1, color: C.ink, fontFamily: F.regular, fontSize: 17, outlineWidth: 0, outlineStyle: 'none' } as object, p.style]} />
  );
}

/** ".summary": label on the left, value on the right, hairlines between */
export function Summary({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <View style={{ backgroundColor: C.fill1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 2 }}>
      {rows.map(([k, v], i) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
          <T style={{ fontSize: 15, color: C.ink2 }}>{k}</T>
          {typeof v === 'string' ? <T style={{ flexShrink: 1, fontSize: 15, fontWeight: '500', textAlign: 'right' }}>{v}</T> : v}
        </View>
      ))}
    </View>
  );
}
/** a value with a small faint second line */
export function TwoLine({ a, b }: { a: string; b: string }) {
  return (
    <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
      <T style={{ fontSize: 15, fontWeight: '500', textAlign: 'right' }}>{a}</T>
      <T style={{ fontSize: 13, color: C.ink3, textAlign: 'right' }}>{b}</T>
    </View>
  );
}
