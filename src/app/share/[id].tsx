import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { fmtDT } from '../../domain/format.ts';
import { addGrant, curVersion, isSealed, keep, textOfBlocks } from '../../domain/rules.ts';
import { LIVE } from '../../config';
import { createSending } from '../../net/send';
import { grantFromForm, newShareForm, shareDeliverAt, shareError, shareOpenAt, versionName, whenLine, type ShareForm } from '../../domain/share.ts';
import { useFeedback } from '../../ui/feedback';
import { feel } from '../../ui/feel';
import { Field, Form, Input, PickRow, Radio, SubLabel, Summary, TwoLine, WhenCard } from '../../ui/form';
import { Btn, Chip, IconBtn, T } from '../../ui/kit';
import { BlocksView } from '../../ui/media/Blocks';
import { EASE } from '../../ui/motion';
import { DateStep } from '../../ui/sheets/DateStep';
import { TZ } from '../../ui/sheets/SealSheet';
import { Check } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

const H = 3600e3;

/** Birine gönder (demo): choose who, how and when; then see exactly what they will see. */
export default function Share() {
  useNoGalaxy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update, now } = useStore();
  const { hud, toast } = useFeedback();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const u = get(id);
  const [f, setF] = useState<ShareForm | null>(() => (u ? newShareForm(u.state === 'draft' ? keep(u, now()) : u, now()) : null));
  const [step, setStep] = useState<1 | 2>(1);
  const [err, setErr] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);

  // v3: a draft is kept the moment you start sending it
  useEffect(() => { if (u && u.state === 'draft') update(keep(u, now())); }, [u, update, now]);
  useEffect(() => { if (u && isSealed(u)) { toast('Mühürlüyken paylaşılamaz.'); router.back(); } }, [u, toast]);

  // each step slides in from the side it comes from (v3's push / pop)
  const x = useSharedValue(reduce ? 0 : 34), o = useSharedValue(reduce ? 1 : 0);
  const go = (s: 1 | 2) => {
    if (!reduce) { x.set(s === 2 ? 34 : -34); o.set(0); }
    setStep(s);
  };
  useEffect(() => { x.set(withTiming(0, { duration: 420, easing: EASE })); o.set(withTiming(1, { duration: 420, easing: EASE })); }, [step, x, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateX: x.get() }] }));

  if (!u || !f || u.state === 'draft' || !u.versions.length) return null;
  const set = (p: Partial<ShareForm>) => { setErr(null); setF({ ...f, ...p }); };
  const t = now();
  const ver = u.versions.find(v => v.seq === f.ver) ?? curVersion(u);

  const next = () => {
    const e = shareError(f, t);
    if (e) { setErr(e); feel('error'); return; }
    setConsent(false); go(2);
  };
  const create = async () => {
    if (!consent || busy) return;
    const base = grantFromForm(LIVE ? { ...f, when: 'now', mode: 'copy' } : f, t);
    let real: { sid: string; url: string } | null = null;
    if (LIVE) {
      const text = textOfBlocks(ver.blocks).trim();
      if (!text) { toast('Şimdilik yalnızca yazı gönderilebiliyor.'); return; }
      setBusy(true);
      try { real = await createSending({ to: base.recipient, text, label: versionName(ver.seq), writtenAt: ver.createdAt, deliverAt: base.deliverAt, openAt: base.openAt, expiry: base.expiry }); }
      catch { setBusy(false); feel('error'); toast('Gönderilemedi. İnternet bağlantını kontrol edip yeniden dene.'); return; }
      setBusy(false);
    }
    const r = addGrant(u, base, t);
    const g = real ? { ...r.g, ...real } : r.g;
    const nu = real ? { ...r.u, shares: r.u.shares.map(x => (x.id === g.id ? g : x)) } : r.u;
    update(nu); feel('success');
    router.replace({ pathname: '/grant/[id]', params: { id: u.id, g: g.id } });
    hud('send', f.when === 'later' ? 'Yola çıktı' : 'Gönderim hazır');
  };

  const openAt = shareOpenAt(f, t);
  const header = (
    <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
      {step === 1
        ? <IconBtn name="close" label="Gönderimden çık" onPress={() => router.back()} />
        : <IconBtn name="back" label="Geri" onPress={() => go(1)} />}
      <View style={{ flex: 1, alignItems: 'center' }}><Chip center tone="sand" label={LIVE ? 'Gönderim' : 'Gönderim · DEMO'} /></View>
      <View style={{ width: 40 }} />
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      {header}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Animated.View style={[{ flex: 1 }, st]}>
          <ScrollView key={step} contentContainerStyle={{ paddingHorizontal: 16 }} keyboardShouldPersistTaps="handled">
            {step === 1 ? (
              <Form>
                <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>Birine gönder</T>
                {u.versions.length > 1 && (
                  <Field label="Sürüm">
                    <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
                      {[...u.versions].reverse().map(v => (
                        <Radio key={v.seq} on={f.ver === v.seq} title={`${versionName(v.seq)}${v.seq === curVersion(u).seq ? ' · güncel' : ''}`} sub={fmtDT(v.createdAt)} onPress={() => set({ ver: v.seq })} />
                      ))}
                    </View>
                  </Field>
                )}
                <Field label="Kime?">
                  <Input accessibilityLabel="Kime?" value={f.recipient} onChangeText={v => set({ recipient: v })} placeholder="Örn. Deniz" autoComplete="off" />
                </Field>
                {!LIVE && <Field label="Nasıl ulaşsın?">
                  <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
                    <Radio on={f.mode === 'copy' && f.when !== 'later'} disabled={f.when === 'later'} icon="copy" title="Linki ben ileteceğim" sub={f.when === 'later' ? 'Sürprizde kullanılamaz' : 'Sen istediğin yerden gönderirsin'} onPress={() => set({ mode: 'copy' })} />
                    <Radio on={f.mode === 'notify' || f.when === 'later'} icon="bell" title="Unsaid ona haber versin" sub="Zamanı gelince bildirim gider" onPress={() => set({ mode: 'notify' })} />
                  </View>
                </Field>}
                <Field label={LIVE ? 'Ne zaman açılabilsin?' : 'Ne zaman?'}>
                  {!LIVE && <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
                    <WhenCard on={f.when !== 'later'} title="Şimdi ulaşsın" sub="Bir şey bıraktığını bilsin. Açılışı bekletebilirsin." onPress={() => set({ when: 'now' })} />
                    <WhenCard on={f.when === 'later'} title="Sürpriz" sub="O güne kadar hiçbir şey bilmesin." onPress={() => set({ when: 'later' })} />
                  </View>}
                  {f.when === 'later' && !LIVE ? (
                    <>
                      <SubLabel>Hangi gün ulaşsın?</SubLabel>
                      <PickRow label="Hangi gün ulaşsın?" value={f.deliver} onChange={k => set({ deliver: k })} options={[['1d', 'Yarın'], ['7d', '1 hafta sonra'], ['30d', '1 ay sonra'], ['custom', 'Tarih seç']]} />
                      {f.deliver === 'custom' && <DateStep value={f.dcustom} min={t + H} onChange={v => set({ dcustom: v })} />}
                    </>
                  ) : (
                    <>
                      {!LIVE && <SubLabel>Ne zaman açılabilsin?</SubLabel>}
                      <PickRow label="Ne zaman açılabilsin?" value={f.open} onChange={k => set({ open: k })} options={[['now', 'Hemen'], ['1d', 'Yarın'], ['7d', '1 hafta sonra'], ['custom', 'Tarih seç']]} />
                      {f.open === 'custom' && <DateStep value={f.custom} min={t + H} onChange={v => set({ custom: v })} />}
                    </>
                  )}
                  <T accessibilityLiveRegion="polite" style={{ marginTop: 4, fontSize: 14, fontWeight: '600' }}>{whenLine(f, t)}</T>
                  {!!err && <T style={{ fontSize: 14, color: C.danger }}>{err}</T>}
                </Field>
                <Field label="Açıldıktan sonra ne kadar kalsın?">
                  <PickRow label="Açıldıktan sonra ne kadar kalsın?" value={f.expiry} onChange={k => set({ expiry: k })} options={[['none', 'Süresiz'], ['7d', '7 gün'], ['30d', '30 gün']]} />
                </Field>
              </Form>
            ) : (
              <Form>
                <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>Alıcı bunu görecek</T>
                <View style={{ backgroundColor: C.fill1, borderRadius: 18, padding: 18 }}><BlocksView blocks={LIVE ? ver.blocks.filter(b => b.type === 'text') : ver.blocks} textSize={19} textLine={27} /></View>
                {LIVE && ver.blocks.some(b => b.type !== 'text') && <Chip tone="slate" icon="image" label="Ses, fotoğraf ve çizim sende kalır; yalnızca yazı gider." />}
                <Summary rows={[
                  ['Alıcı', f.recipient.trim() || 'Adsız alıcı'],
                  ['Sürüm', `${versionName(ver.seq)} (sabit)`],
                  ['Nasıl', LIVE || (f.mode === 'copy' && f.when !== 'later') ? 'Linki sen ileteceksin' : 'Unsaid haber verecek'],
                  ['Ulaşma', f.when === 'later' ? <TwoLine a={fmtDT(shareDeliverAt(f, t))} b="Sürpriz · o güne kadar habersiz" /> : 'Şimdi'],
                  ['Açılış', f.when === 'later' ? 'Ulaşınca' : openAt <= t + 60e3 ? 'Hemen' : <TwoLine a={fmtDT(openAt)} b={TZ} />],
                  ['Açık kalma', f.expiry === 'none' ? 'Süresiz' : f.expiry === '7d' ? 'Açılıştan sonra 7 gün' : 'Açılıştan sonra 30 gün'],
                ]} />
                <Check on={consent} onChange={setConsent}><T style={{ fontSize: 15 }}>{LIVE ? 'Linki olan herkes açabilir. Görüldükten sonra geri alınamaz.' : 'Görüldükten sonra geri alınamaz.'}</T></Check>
              </Form>
            )}
          </ScrollView>
        </Animated.View>
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14 + insets.bottom }}>
          {step === 1
            ? <Btn title="Önizle" iconRight="arrow" onPress={next} />
            : <Btn title={busy ? 'Kilitleniyor…' : 'Gönderimi hazırla'} icon="send" disabled={!consent || busy} onPress={() => void create()} />}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
