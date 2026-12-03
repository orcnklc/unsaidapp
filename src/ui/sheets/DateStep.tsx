import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { fmtLong } from '../../domain/format.ts';
import { Icon } from '../Icon';
import { T, tick } from '../kit';
import { C } from '../theme';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WEEK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MINUTES = [0, 15, 30, 45];
const pad = (n: number) => String(n).padStart(2, '0');
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Tarih seç": a month calendar and the hour, in the phone's own time. Never before `min`. */
export function DateStep({ value, min, onChange }: { value: number; min: number; onChange(v: number): void }) {
  const sel = new Date(value);
  const [view, setView] = useState(() => ({ y: sel.getFullYear(), m: sel.getMonth() }));
  const minD = new Date(min);
  const set = (v: number) => { tick(); onChange(v < min ? min : v); };
  const at = (y: number, m: number, d: number, h = sel.getHours(), mi = sel.getMinutes()) => new Date(y, m, d, h, mi).getTime();

  // the month as weeks starting on Monday
  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const lead = (first.getDay() + 6) % 7;
    const days = new Date(view.y, view.m + 1, 0).getDate();
    return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  }, [view]);
  const canBack = view.y > minD.getFullYear() || (view.y === minD.getFullYear() && view.m > minD.getMonth());
  const move = (dm: number) => { tick(); setView(v => { const d = new Date(v.y, v.m + dm, 1); return { y: d.getFullYear(), m: d.getMonth() }; }); };

  const pickDay = (d: number) => {
    const day = new Date(view.y, view.m, d);
    // on the first allowed day, an hour already gone moves to the first one still ahead
    let v = at(view.y, view.m, d);
    if (v < min && sameDay(day, minD)) v = min;
    set(v);
  };

  // the hour row keeps the chosen hour in sight
  const hours = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { const t = setTimeout(() => hours.current?.scrollTo({ x: Math.max(0, sel.getHours() * 52 - 120), animated: false }), 0); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ gap: 12, padding: 14, borderRadius: 16, backgroundColor: C.fill1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Nav icon="back" label="Önceki ay" off={!canBack} onPress={() => move(-1)} />
        <View style={{ flex: 1, alignItems: 'center', minHeight: 40, justifyContent: 'center' }}>
          <T accessibilityRole="header" style={{ fontSize: 17, fontWeight: '600' }}>{`${MONTHS[view.m]} ${view.y}`}</T>
        </View>
        <Nav icon="back" flip label="Sonraki ay" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Pill grow label="− 1 yıl" on={false} off={!canBack || view.y - 1 < minD.getFullYear() || (view.y - 1 === minD.getFullYear() && view.m < minD.getMonth())} onPress={() => move(-12)} />
        <Pill grow label="+ 1 yıl" on={false} off={false} onPress={() => move(12)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map(w => <T key={w} style={{ flex: 1, textAlign: 'center', fontSize: 12, color: C.ink3, fontWeight: '600' }}>{w}</T>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 42 }} />;
          const day = new Date(view.y, view.m, d);
          const past = new Date(view.y, view.m, d, 23, 59).getTime() < min;
          const on = sameDay(day, sel);
          const today = sameDay(day, new Date());
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${d} ${MONTHS[view.m]}`} accessibilityState={{ selected: on, disabled: past }} disabled={past} onPress={() => pickDay(d)}
              style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : 'transparent', borderWidth: today && !on ? 1 : 0, borderColor: C.ink3 }}>
                <T style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? '#0B0B12' : past ? C.ink3 : C.ink, opacity: past ? 0.4 : 1 }}>{d}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ height: 1, backgroundColor: C.fill1 }} />
      <T style={{ fontSize: 13, color: C.ink2, fontWeight: '600' }}>SAAT</T>
      <ScrollView ref={hours} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {Array.from({ length: 24 }, (_, h) => {
          const v = at(sel.getFullYear(), sel.getMonth(), sel.getDate(), h, sel.getMinutes());
          return <Pill key={h} label={pad(h)} on={sel.getHours() === h} off={at(sel.getFullYear(), sel.getMonth(), sel.getDate(), h, 59) < min} onPress={() => set(v)} />;
        })}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {MINUTES.map(mi => {
          const v = at(sel.getFullYear(), sel.getMonth(), sel.getDate(), sel.getHours(), mi);
          return <Pill key={mi} grow label={`:${pad(mi)}`} on={sel.getMinutes() === mi} off={v < min} onPress={() => set(v)} />;
        })}
      </View>
      <T style={{ fontSize: 14, color: C.ink2, textAlign: 'center' }}>{fmtLong(value)}</T>
    </View>
  );
}

function Nav({ icon, flip, label, off, onPress }: { icon: 'back'; flip?: boolean; label: string; off?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill1, opacity: off ? 0.3 : 1, transform: [{ scale: pressed ? 0.92 : 1 }, { scaleX: flip ? -1 : 1 }] })}>
      <Icon name={icon} size={18} />
    </Pressable>
  );
}

function Pill({ label, on, off, grow, onPress }: { label: string; on: boolean; off: boolean; grow?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={onPress}
      style={({ pressed }) => ({ flex: grow ? 1 : undefined, minWidth: 46, height: 40, paddingHorizontal: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.fill1, opacity: off ? 0.3 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <T style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? '#0B0B12' : C.ink, fontVariant: ['tabular-nums'] }}>{label}</T>
    </Pressable>
  );
}
