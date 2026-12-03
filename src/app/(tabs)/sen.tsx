import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { ui } from '../../state/ui';
import type { Settings } from '../../domain/types.ts';
import { DAY } from '../../domain/rules.ts';
import { fmtLong } from '../../domain/format.ts';
import { useFeedback } from '../../ui/feedback';
import { feel } from '../../ui/feel';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Btn, Chip, T, tick } from '../../ui/kit';
import { unlockWithDevice } from '../../ui/LockGate';
import { ExportSheet, HowSheet, PlusSheet, WipeSheet } from '../../ui/sheets/SenSheets';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';
import { Sheet, SheetHead, Switch } from '../../ui/Sheet';
import * as Linking from 'expo-linking';
import { LIVE, SITE_URL } from '../../config';
import { useSync } from '../../state/sync';
import { findCell } from '../../net/near';
import { track } from '../../net/usage';
import { appleAvailable, currentAccount, deleteAccount, signInWithApple, type Account } from '../../net/account';

function offsetLabel(ms: number) { const d = Math.floor(ms / DAY), h = Math.round((ms % DAY) / 3600e3); return [d ? d + ' gün' : '', h ? h + ' saat' : ''].filter(Boolean).join(' ') || 'birkaç dakika'; }

/** Sen: how it works, sound and previews, the demo clock, privacy and the lock, your data. */
export default function Sen() {
  useNoGalaxy();
  const { items, app, setApp, clearAll, now, update } = useStore();
  const { hud, toast } = useFeedback();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<null | 'how' | 'plus' | 'export' | 'wipe' | 'account' | 'delacct'>(null);
  const { kick } = useSync();
  const [acct, setAcct] = useState<Account>(null);
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  const loadAcct = useCallback(() => { if (LIVE) void currentAccount().then(setAcct).catch(() => {}); }, []);
  useFocusEffect(loadAcct);
  useEffect(() => { void appleAvailable().then(setApple); }, []);
  const near = async (v: boolean) => {
    if (!v) { setApp(a => ({ ...a, settings: { ...a.settings, near: false, cell: null } })); return; }
    const cell = LIVE ? await findCell(true) : null;
    if (LIVE && !cell) { toast('Konum izni olmadan açılamıyor. Ayarlar’dan izin verebilirsin.'); return; }
    setApp(a => ({ ...a, settings: { ...a.settings, near: true, cell } }));
  };
  const appleIn = async () => {
    setBusy(true);
    try {
      const r = await signInWithApple();
      if (r !== 'cancelled') { track('apple_linked'); feel('success'); hud('lock', r === 'linked' ? 'Hesabın Apple’a bağlandı' : 'Apple ile girildi'); kick(); }
    } catch { toast('Şu an bağlanamadı. Biraz sonra yeniden dene.'); }
    finally { setBusy(false); loadAcct(); }
  };
  const removeAccount = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      // what was in the sky is gone with it; your Unsaids on this phone stay
      setApp(a => ({ ...a, outbox: [], human: { ...a.human, lights: {}, felt: [] } }));
      items.filter(u => u.public?.sid).forEach(u => update({ ...u, public: null }));
      setSheet(null); feel('success'); toast('Hesabın ve gökyüzündeki her şeyin silindi.');
    } catch { toast('Silinemedi. İnternet bağlantını kontrol edip yeniden dene.'); }
    finally { setBusy(false); loadAcct(); }
  };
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
          <SwitchRow title="Yakınımdakiler" sub="Gökyüzü’nde etrafındakilerin bıraktıkları. Kabaca şehrin kadar; kesin konumun gitmez." on={!!app.settings.near} onChange={v => void near(v)} last />
        </Card>

        {LIVE && (
          <Card pad={4}>
            <Row icon="user" title="Hesap" onPress={() => setSheet('account')} right={<Chip label={acct?.apple ? 'Apple' : 'İsimsiz'} />} last />
          </Card>
        )}

        {!LIVE && <Card>
          <H3 icon="clock">Demo saati</H3>
          <T style={{ marginTop: 10, fontWeight: '500' }}>{fmtLong(now())}</T>
          {off > 0 && <T style={{ fontSize: 13, color: '#F1D2A0' }}>{`+${offsetLabel(off)}`}</T>}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {([[3600e3, '+1 saat'], [DAY, '+1 gün'], [7 * DAY, '+7 gün'], [30 * DAY, '+30 gün']] as const).map(([d, l]) => <Pick key={l} label={l} onPress={() => clock(d)} />)}
            {off > 0 && <Pick label="Sıfırla" onPress={() => clock('reset')} />}
          </View>
        </Card>}

        <Card>
          <H3 icon="shield">Gizlilik</H3>
          <T style={{ fontSize: 13, color: C.ink2, marginTop: 6 }}>{LIVE ? 'Yazdıkların bu telefonda kalır. Sunucuya yalnızca gökyüzüne bıraktığın yazılar gider.' : 'Yalnızca bu cihazda. Şifreli değil.'}</T>
          <SwitchRow title="Açılışta kilitle" sub="Uygulamadan çıkınca ekran kapanır, Face ID ile açılır." on={!!app.settings.lock} onChange={v => void lock(v)} last={!LIVE} />
          {LIVE && <SwitchRow title="Kullanım verisi paylaş" sub="Unsaid’i iyileştirmek için isimsiz sayılar: hangi adımlara gelindiği. Yazdıkların, kim olduğun ve konumun asla." on={app.settings.usage !== false} onChange={v => set('usage', v)} last />}
        </Card>

        <Card pad={4}>
          {!LIVE && <Row icon="spark" title="Unsaid+" onPress={() => setSheet('plus')} right={app.plus ? <Chip label="Aktif" /> : undefined} />}
          <Row icon="export" title="Verilerini dışa aktar" onPress={() => setSheet('export')} />
          <Row icon="refresh" title="Tanıtımı yeniden göster" onPress={() => router.push('/onboarding')} />
          {!LIVE && <Row icon="globe" title="Gökyüzünü sıfırla" onPress={() => { setApp(a => ({ ...a, human: { ...a.human, seen: [], slots: {}, newIds: [], lastVisit: 0, cam: null } })); toast('Gökyüzü sıfırlandı.'); }} />}
          <Row icon="trash" title="Tüm verileri sil" danger onPress={() => setSheet('wipe')} last />
        </Card>

        {LIVE && <Card pad={4}>
          <Row icon="shield" title="Gizlilik politikası" onPress={() => void Linking.openURL(`${SITE_URL}/gizlilik/`)} />
          <Row icon="globe" title="Topluluk kuralları" onPress={() => void Linking.openURL(`${SITE_URL}/kurallar/`)} />
          <Row icon="info" title="Destek" onPress={() => void Linking.openURL(`${SITE_URL}/destek/`)} last />
        </Card>}

        <T style={{ fontSize: 13, color: C.ink3, textAlign: 'center' }}>{`v${Constants.expoConfig?.version ?? '0'}`}</T>
      </ScrollView>

      {sheet === 'how' && <HowSheet onClose={() => setSheet(null)} />}
      {sheet === 'plus' && <PlusSheet plus={app.plus} onClose={() => setSheet(null)}
        onStart={() => { setApp(a => ({ ...a, plus: true })); setSheet(null); feel('success'); hud('spark', 'Unsaid+ açıldı'); }}
        onCancel={() => { setApp(a => ({ ...a, plus: false })); setSheet(null); toast('Unsaid+ kapatıldı'); }} />}
      {sheet === 'account' && (
        <Sheet onClose={() => setSheet(null)} label="Hesap">
          <SheetHead title="Hesap" sub={acct?.apple ? 'Apple ile bağlı. Adın ve e-postan alınmadı.' : 'Şu an isimsiz. Gökyüzündeki izlerin bu telefona bağlı.'} onClose={() => setSheet(null)} />
          <View style={{ gap: 12 }}>
            {!acct?.apple && (apple ? (
              <>
                <T style={{ fontSize: 14, color: C.ink2 }}>Apple ile girersen, telefon değişse de gökyüzündeki izlerin seninle kalır. Apple’dan adını ya da e-postanı istemeyiz.</T>
                <AppleAuthentication.AppleAuthenticationButton buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN} buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={14} style={{ height: 52, opacity: busy ? 0.5 : 1 }} onPress={() => { if (!busy) void appleIn(); }} />
              </>
            ) : <T style={{ fontSize: 14, color: C.ink2 }}>Apple ile giriş bu cihazda yok.</T>)}
            <Btn title="Hesabımı sil" icon="trash" kind="secondary" disabled={busy || !acct} onPress={() => setSheet('delacct')} />
            <T style={{ fontSize: 13, color: C.ink3 }}>Hesabını silmek, sunucudaki her şeyini kaldırır: gökyüzüne bıraktıkların, ışıkların, notların. Telefonundaki Unsaid’ler silinmez.</T>
          </View>
        </Sheet>
      )}
      {sheet === 'delacct' && (
        <Sheet onClose={() => setSheet('account')} label="Hesabımı sil">
          <SheetHead title="Hesabın silinsin mi?" sub="Gökyüzüne bıraktıkların, ışıkların ve notların sunucudan kalıcı olarak silinir. Bu geri alınamaz." onClose={() => setSheet('account')} />
          <View style={{ gap: 10 }}>
            <Btn title="Evet, hesabımı sil" icon="trash" kind="danger" disabled={busy} onPress={() => void removeAccount()} />
            <Btn title="Vazgeç" kind="secondary" onPress={() => setSheet('account')} />
          </View>
        </Sheet>
      )}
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
