import { useState } from 'react';
import { View } from 'react-native';
import type { Unsaid } from '../../domain/types.ts';
import { DAY, cancelReminder, isSealed, remind } from '../../domain/rules.ts';
import { fmtLong } from '../../domain/format.ts';
import { Btn, T } from '../kit';
import { C } from '../theme';
import { askNotifyPermission } from '../../state/notify';
import { Picks, Sheet, SheetHead } from '../Sheet';
import { DateStep } from './DateStep';
import { TZ } from './SealSheet';

type Opt = '1h' | 'tom' | '3d' | '1w' | 'custom';
function remDate(opt: Opt, custom: number, now: number) {
  if (opt === 'custom') return custom;
  if (opt === '1h') return now + 3600e3;
  const at9 = (days: number) => { const x = new Date(now); x.setDate(x.getDate() + days); x.setHours(9, 0, 0, 0); return x.getTime(); };
  return { tom: at9(1), '3d': at9(3), '1w': at9(7) }[opt];
}

/** Hatırlat: when should this come back to you? Shows the notification you will get. */
export function RemindSheet({ u, now, onClose, onSet }: { u: Unsaid; now: number; onClose(): void; onSet(next: Unsaid, removed?: boolean): void }) {
  const [opt, setOpt] = useState<Opt>('tom');
  const [custom, setCustom] = useState(Math.floor((now + 2 * DAY) / 60000) * 60000);
  const [err, setErr] = useState<string | null>(null);
  const ts = remDate(opt, custom, now);
  // sealed: the only reminder that makes sense is the moment it can be opened
  if (isSealed(u) && u.sealedUntil) {
    const on = u.reminder?.state === 'scheduled';
    return (
      <Sheet onClose={onClose} label="Hatırlatma">
        <SheetHead title="Hatırlatma" sub={`Mühür ${fmtLong(u.sealedUntil)} açılır.`} onClose={onClose} />
        <View style={{ gap: 10, paddingBottom: 8 }}>
          {on
            ? <Btn title="Hatırlatmayı kaldır" kind="secondary" onPress={() => onSet(cancelReminder(u, now), true)} />
            : <Btn title="Açılınca hatırlat" icon="bell" onPress={() => { void askNotifyPermission(); onSet(remind(u, u.sealedUntil!, now)); }} />}
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet onClose={onClose} label="Hatırlat">
      <SheetHead title="Hatırlat" onClose={onClose} />
      <View style={{ gap: 22, paddingBottom: 8 }}>
        <Picks label="Ne zaman" value={opt} onChange={k => { setOpt(k); setErr(null); }}
          options={[['1h', '1 saat sonra'], ['tom', 'Yarın 09:00'], ['3d', '3 gün sonra'], ['1w', '1 hafta sonra'], ['custom', 'Tarih seç']]} />
        {opt === 'custom' && <DateStep value={custom} min={now + 60000} onChange={v => { setCustom(v); setErr(null); }} />}
        <T style={{ fontSize: 13, color: C.ink2 }}>{`${fmtLong(ts)} · ${TZ}`}</T>
        {!!err && <T style={{ color: C.danger, fontSize: 14 }}>{err}</T>}
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.fill1 }}>
          <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: '#000', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontSize: 20, fontWeight: '700', letterSpacing: -1 }}>u</T>
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14, fontWeight: '600' }}>unsaid</T>
            <T style={{ fontSize: 14, color: C.ink2 }}>Dönmek istediğin bir Unsaid var.</T>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <Btn title="Kur" icon="bell" onPress={() => { if (ts <= now) { setErr('Geçmiş bir zaman seçilemez.'); return; } void askNotifyPermission(); onSet(remind(u, ts, now)); }} />
          {u.reminder?.state === 'scheduled' && <Btn title="Kaldır" kind="secondary" onPress={() => onSet(cancelReminder(u, now), true)} />}
        </View>
      </View>
    </Sheet>
  );
}
