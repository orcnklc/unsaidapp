import { useState } from 'react';
import { View } from 'react-native';
import type { Unsaid } from '../../domain/types.ts';
import { DAY, RuleError, activeGrants, extendingSeal, seal } from '../../domain/rules.ts';
import { fmtDT, fmtLong } from '../../domain/format.ts';
import { Icon } from '../Icon';
import { Pearl } from '../Pearl';
import { T } from '../kit';
import { C } from '../theme';
import { askNotifyPermission } from '../../state/notify';
import { Check, HoldButton, Picks, Sheet, SheetHead } from '../Sheet';
import { DateStep } from './DateStep';

type Opt = '1d' | '7d' | '30d' | 'custom';
export const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Yerel saat'; } catch { return 'Yerel saat'; } })();

/** v3: 1/7/30 days from the next full hour (or from the current opening when extending), or a date. */
export function sealOptions(now: number, from?: number | null) {
  let base: number;
  if (from) base = from; else { const h = new Date(now); h.setMinutes(0, 0, 0); base = h.getTime() + 3600e3; }
  return { '1d': base + DAY, '7d': base + 7 * DAY, '30d': base + 30 * DAY };
}

/** Mühürle / Uzat. Hold to confirm. A seal only ever moves forward. */
export function SealSheet({ u, now, preset = '7d', onClose, onSealed }: { u: Unsaid; now: number; preset?: Opt; onClose(): void; onSealed(next: Unsaid): void }) {
  const ext = extendingSeal(u, now);
  const from = ext ? u.sealedUntil ?? now : null;
  const [opt, setOpt] = useState<Opt>(preset);
  const [custom, setCustom] = useState(Math.floor(((ext ? u.sealedUntil ?? now : now) + 14 * DAY) / 60000) * 60000);
  const [remind, setRemind] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const ts = opt === 'custom' ? custom : sealOptions(now, from)[opt];
  const grants = activeGrants(u, now).length;
  const confirm = () => {
    try { const next = seal(u, ts, now, { remind, tz: TZ }); void askNotifyPermission(); onSealed(next); }
    catch (e) {
      if (!(e instanceof RuleError)) throw e;
      setErr(ext && ts <= (u.sealedUntil ?? 0) ? `Mühürlüyken açılış yalnızca ileri alınabilir. ${fmtDT(u.sealedUntil ?? 0)} sonrasını seç.` : ts <= now ? 'Geçmiş bir tarih seçilemez. İleri bir zaman seç.' : e.message);
    }
  };
  return (
    <Sheet onClose={onClose} label="Mühürle">
      <SheetHead title={ext ? 'Uzat' : 'Mühürle'} onClose={onClose} />
      <View style={{ gap: 22, paddingBottom: 8 }}>
        <Picks label="Süre" value={opt} onChange={k => { setOpt(k); setErr(null); }}
          options={[['1d', ext ? '+1 gün' : '1 gün'], ['7d', ext ? '+7 gün' : '7 gün'], ['30d', ext ? '+30 gün' : '30 gün'], ['custom', 'Tarih seç']]} />
        {opt === 'custom' && <DateStep value={custom} min={ext ? (u.sealedUntil ?? now) + 60000 : now + 60000} onChange={v => { setCustom(v); setErr(null); }} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: C.fill1 }}>
          <Pearl hue={0} size={52} sealed still />
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 11.5, letterSpacing: 1.15, color: C.ink3, fontWeight: '600' }}>AÇILIŞ</T>
            <T style={{ fontSize: 18, fontWeight: '600', marginTop: 2 }}>{fmtLong(ts)}</T>
          </View>
        </View>
        {!!err && <T style={{ color: C.danger, fontSize: 14 }}>{err}</T>}
        <Check on={remind} onChange={setRemind}><Icon name="bell" size={16} /><T style={{ fontSize: 15 }}>Açılınca hatırlat</T></Check>
        {/* say what happens to a reminder that would ring while it is still sealed */}
        {u.reminder?.state === 'scheduled' && u.reminder.at < ts && <Note icon="bell" text={remind ? 'Önceki hatırlatma açılış anına taşınır' : 'Önceki hatırlatma kalkar'} />}
        {u.public?.state === 'published' && <Note icon="globe" text="Gökyüzünde kalır" />}
        {grants > 0 && <Note icon="info" text={`${grants} paylaşım açık kalır`} />}
        <HoldButton label="Basılı tut" icon="lock" onDone={confirm} />
      </View>
    </Sheet>
  );
}

function Note({ icon, text }: { icon: 'globe' | 'info' | 'bell'; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'rgba(255,215,160,0.09)' }}>
      <Icon name={icon} size={18} color={C.warm} />
      <T style={{ fontSize: 13, color: C.warm }}>{text}</T>
    </View>
  );
}
