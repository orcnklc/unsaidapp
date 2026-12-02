import { Pressable, ScrollView, View } from 'react-native';
import type { Unsaid } from '../domain/types.ts';
import { STATE_LABEL, activeGrants, entryLabel, isSealed, sealReady } from '../domain/rules.ts';
import { fmtD, fmtDT, fmtMonth, up } from '../domain/format.ts';
import { Icon } from './Icon';
import { Pearl } from './Pearl';
import { T, tick } from './kit';
import { C } from './theme';

/** One row of v3's list: pearl, first line, state and date. */
export function EntryRow({ u, now, onPress }: { u: Unsaid; now: number; onPress(): void }) {
  const s = isSealed(u), ready = sealReady(u, now);
  const meta = s ? (ready ? 'Açılmaya hazır' : `Mühürlü · ${fmtDT(u.sealedUntil ?? 0)} tarihinde açılır`)
    : `${STATE_LABEL[u.state]} · ${fmtD(u.createdAt)}${u.versions.length > 1 ? ' · ' + u.versions.length + ' sürüm' : ''}`;
  const extra = [u.demo ? 'Örnek' : '', activeGrants(u, now).length ? 'Gönderildi' : '', u.reminder?.state === 'scheduled' ? 'Hatırlatma' : ''].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 6, borderRadius: 18, backgroundColor: C.fill1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <Pearl hue={u.hue} size={42} sealed={s} ready={ready} draft={u.state === 'draft'} still />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>{entryLabel(u)}</T>
        <T numberOfLines={1} style={{ fontSize: 13, color: C.ink3, marginTop: 2 }}>{meta + (extra ? ' · ' + extra : '')}</T>
      </View>
      <Icon name="chev" size={16} color={C.ink3} />
    </Pressable>
  );
}

/** Newest first, grouped by month, as in v3. */
export function EntryList({ list, now, onOpen, empty, top = 0, bottom = 120, scroll = true }: { list: Unsaid[]; now: number; onOpen(id: string): void; empty?: string; top?: number; bottom?: number; scroll?: boolean }) {
  const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt);
  const out: React.ReactNode[] = []; let last = '';
  for (const u of sorted) {
    const m = fmtMonth(u.createdAt);
    if (m !== last) { out.push(<T key={'h' + m} style={{ fontSize: 11.5, letterSpacing: 1.15, color: C.ink3, fontWeight: '600', marginTop: 18, marginBottom: 6 }}>{up(m)}</T>); last = m; }
    out.push(<EntryRow key={u.id} u={u} now={now} onPress={() => onOpen(u.id)} />);
  }
  const body = sorted.length ? out : <T style={{ color: C.ink2, fontSize: 15, marginTop: 18 }}>{empty || 'Henüz yok.'}</T>;
  if (!scroll) return <View style={{ paddingHorizontal: 16 }}>{body}</View>;
  return <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top + 4, paddingBottom: bottom }} keyboardShouldPersistTaps="handled">{body}</ScrollView>;
}
