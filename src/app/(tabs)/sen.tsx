import { useState } from 'react';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { useSeed } from '../../state/useSeed';
import { ui } from '../../state/ui';
import type { Settings } from '../../domain/types.ts';
import { DAY } from '../../domain/rules.ts';
import { fmtLong } from '../../domain/format.ts';
import { useFeedback } from '../../ui/feedback';
import { feel } from '../../ui/feel';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Chip, T, tick } from '../../ui/kit';
import { unlockWithDevice } from '../../ui/LockGate';
import { Switch } from '../../ui/Sheet';
import { ExportSheet, HowSheet, PlusSheet, WipeSheet } from '../../ui/sheets/SenSheets';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

function offsetLabel(ms: number) { const d = Math.floor(ms / DAY), h = Math.round((ms % DAY) / 3600e3); return [d ? d + ' gün' : '', h ? h + ' saat' : ''].filter(Boolean).join(' ') || 'birkaç dakika'; }

/** Sen: how it works, sound and previews, the demo clock, privacy and the lock, your data. */
export default function Sen() {
  useNoGalaxy();
  const { items, app, setApp, clearAll, now } = useStore();
  const { hud, toast } = useFeedback();
  const seed = useSeed();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<null | 'how' | 'plus' | 'export' | 'wipe'>(null);
  const set = (k: keyof Settings, v: boolean) => setApp(a => ({ ...a, settings: { ...a.settings, [k]: v } }));
  const off = app.clockOffset || 0;
  const clock = (d: number | 'reset') => {
    setApp(a => ({ ...a, clockOffset: d === 'reset' ? 0 : (a.clockOffset || 0) + d }));
    toast(d === 'reset' ? 'Demo saati sıfırlandı.' : 'Saat ileri alındı.');
  };
  const lock = async (v: boolean) => {
    // turning the lock on asks for Face ID once, so you know it works
    if (v && !(await unlockWithDevice())) { toast('Face ID doğrulanamadı.'); return; }
    ui.set({ unlocked: true });
    set('lock', v);
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, justifyContent: 'center' }}>
        <T accessibilityRole="header" style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>Sen</T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 120, gap: 22 }}>
        <Card pad={4}><Row icon="info" title="Unsaid nasıl çalışır?" onPress={() => setSheet('how')} last /></Card>

        <Card>
          <SwitchRow title="Sesler" on={app.settings.sound !== false} onChange={v => set('sound', v)} />
          <SwitchRow title="Bana gösterilen Bende de’ler" on={app.settings.notes !== false} onChange={v => set('notes', v)} />
          <SwitchRow title="Fotoğraf önizlemesi" on={!!app.settings.photoPreviews} onChange={v => set('photoPreviews', v)} />
          <SwitchRow title="Yakınımdakiler" sub="Gökyüzü’nde etrafındakilerin bıraktıkları. Kabaca şehrin kadar; kesin konumun gitmez." on={!!app.settings.near} onChange={v => set('near', v)} last />
        </Card>

        <Card>
          <H3 icon="clock">Demo saati</H3>
          <T style={{ marginTop: 10, fontWeight: '500' }}>{fmtLong(now())}</T>
          {off > 0 && <T style={{ fontSize: 13, color: '#F1D2A0' }}>{`+${offsetLabel(off)}`}</T>}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {([[3600e3, '+1 saat'], [DAY, '+1 gün'], [7 * DAY, '+7 gün'], [30 * DAY, '+30 gün']] as const).map(([d, l]) => <Pick key={l} label={l} onPress={() => clock(d)} />)}
            {off > 0 && <Pick label="Sıfırla" onPress={() => clock('reset')} />}
          </View>
        </Card>

        <Card>
          <H3 icon="shield">Gizlilik</H3>
          <T style={{ fontSize: 13, color: C.ink2, marginTop: 6 }}>Yalnızca bu cihazda. Şifreli değil.</T>
          <SwitchRow title="Açılışta kilitle" sub="Uygulamadan çıkınca ekran kapanır, Face ID ile açılır." on={!!app.settings.lock} onChange={v => void lock(v)} last />
        </Card>

        <Card pad={4}>
          <Row icon="spark" title="Unsaid+" onPress={() => setSheet('plus')} right={app.plus ? <Chip label="Aktif" /> : undefined} />
          <Row icon="export" title="Verilerini dışa aktar" onPress={() => setSheet('export')} />
          <Row icon="layers" title="Örnek Unsaid’leri ekle" onPress={() => void seed()} />
          <Row icon="refresh" title="Tanıtımı yeniden göster" onPress={() => router.push('/onboarding')} />
          <Row icon="globe" title="Gökyüzünü sıfırla" onPress={() => { setApp(a => ({ ...a, human: { ...a.human, seen: [], slots: {}, newIds: [], lastVisit: 0, cam: null } })); toast('Gökyüzü sıfırlandı.'); }} />
          <Row icon="trash" title="Tüm verileri sil" danger onPress={() => setSheet('wipe')} last />
        </Card>

        <T style={{ fontSize: 13, color: C.ink3, textAlign: 'center' }}>{`v${Constants.expoConfig?.version ?? '0'}`}</T>
      </ScrollView>

      {sheet === 'how' && <HowSheet onClose={() => setSheet(null)} />}
      {sheet === 'plus' && <PlusSheet plus={app.plus} onClose={() => setSheet(null)}
        onStart={() => { setApp(a => ({ ...a, plus: true })); setSheet(null); feel('success'); hud('spark', 'Unsaid+ açıldı'); }}
        onCancel={() => { setApp(a => ({ ...a, plus: false })); setSheet(null); toast('Unsaid+ kapatıldı'); }} />}
      {sheet === 'export' && <ExportSheet items={items} app={app} onClose={() => setSheet(null)} />}
      {sheet === 'wipe' && <WipeSheet onClose={() => setSheet(null)} onConfirm={() => { setSheet(null); void clearAll().then(() => router.replace('/onboarding')); }} />}
    </View>
  );
}

function Card({ children, pad = 14 }: { children: React.ReactNode; pad?: number }) {
  return <View style={{ backgroundColor: C.fill1, borderRadius: 18, paddingVertical: pad, paddingHorizontal: 16 }}>{children}</View>;
}
function H3({ icon, children }: { icon: IconName; children: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={14} /><T style={{ fontSize: 15, fontWeight: '600' }}>{children}</T></View>;
}
function SwitchRow({ title, sub, on, onChange, last }: { title: string; sub?: string; on: boolean; onChange(v: boolean): void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={title} onPress={() => { tick(); onChange(!on); }}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 56, marginBottom: last ? 0 : 6 }}>
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '500' }}>{title}</T>
        {!!sub && <T style={{ fontSize: 13, color: C.ink2 }}>{sub}</T>}
      </View>
      <Switch on={on} />
    </Pressable>
  );
}
function Row({ icon, title, onPress, danger, last, right }: { icon: IconName; title: string; onPress(): void; danger?: boolean; last?: boolean; right?: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.hair, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={danger ? C.danger : '#fff'} /></View>
      <T style={{ flex: 1, fontSize: 15, fontWeight: '500', color: danger ? C.danger : C.ink }}>{title}</T>
      {right ?? <Icon name="chev" size={14} color={C.ink3} />}
    </Pressable>
  );
}
function Pick({ label, onPress }: { label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }} style={({ pressed }) => ({ minHeight: 38, paddingHorizontal: 14, borderRadius: 10, backgroundColor: C.fill1, justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <T style={{ fontSize: 14, fontWeight: '500', color: C.ink2 }}>{label}</T>
    </Pressable>
  );
}
