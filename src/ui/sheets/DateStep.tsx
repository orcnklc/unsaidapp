import { Pressable, View } from 'react-native';
import { fmtLong } from '../../domain/format.ts';
import { Icon } from '../Icon';
import { T, tick } from '../kit';
import { C } from '../theme';

const H = 3600e3, D = 24 * H;

/** "Tarih seç": the phone has no web date field, so days and hours step with − and +. Never before `min`. */
export function DateStep({ value, min, onChange }: { value: number; min: number; onChange(v: number): void }) {
  const step = (d: number) => { const v = value + d; tick(); onChange(v < min ? min : v); };
  return (
    <View style={{ gap: 8, padding: 14, borderRadius: 12, backgroundColor: C.fill1 }}>
      <T style={{ fontSize: 15, fontWeight: '500' }}>{fmtLong(value)}</T>
      <Row label="Gün" d={D} value={value} min={min} step={step} />
      <Row label="Saat" d={H} value={value} min={min} step={step} />
    </View>
  );
}

function Row({ label, d, value, min, step }: { label: string; d: number; value: number; min: number; step(d: number): void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T style={{ flex: 1, fontSize: 15, color: C.ink2 }}>{label}</T>
      {([-d, d] as const).map((x, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${label} ${i ? 'ileri' : 'geri'}`} onPress={() => step(x)} disabled={!i && value + x < min}
          style={({ pressed }) => ({ width: 44, height: 40, borderRadius: 10, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center', opacity: !i && value + x < min ? 0.3 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
          <Icon name={i ? 'plus' : 'minus'} size={18} />
        </Pressable>
      ))}
    </View>
  );
}
