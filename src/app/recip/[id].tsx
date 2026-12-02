import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { fmtLong } from '../../domain/format.ts';
import { curVersion, deliverAt, grantState } from '../../domain/rules.ts';
import { feel } from '../../ui/feel';
import { Input } from '../../ui/form';
import { Icon } from '../../ui/Icon';
import { Btn, T, Void, tick } from '../../ui/kit';
import { BlocksView } from '../../ui/media/Blocks';
import { SPRING } from '../../ui/motion';
import { Pearl } from '../../ui/Pearl';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

type Step = 'invite' | 'verify' | 'gated' | 'content';

/** "Alıcı gözüyle": a preview of the web page the recipient would see (demo, nothing leaves the phone). */
export default function Recip() {
  useNoGalaxy();
  const { id, g: gid } = useLocalSearchParams<{ id: string; g: string }>();
  const { get, now } = useStore();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('invite');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [report, setReport] = useState(false);

  const u = get(id); const g = u?.shares.find(x => x.id === gid);
  if (!u || !g) return null;
  const s = grantState(g, now());
  const ver = u.versions.find(v => v.seq === g.versionSeq) ?? curVersion(u);

  const verify = () => {
    if (code.trim() === g.code) { setErr(null); setStep('gated'); }
    else { setErr('Kod eşleşmedi. Tekrar dene.'); feel('error'); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}); }
  };
  const open = () => { tick(); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); setStep('content'); };

  let body: React.ReactNode;
  if (s === 'queued') body = <><Void onPress={() => {}} hideButton /><H1>Henüz ulaşmadı</H1><P>{`Alıcı şu an hiçbir şey görmüyor.\n${fmtLong(deliverAt(g))}`}</P></>;
  else if (s === 'revoked' || s === 'expired') body = <><View style={{ opacity: 0.5 }}><Pearl hue={0} size={128} sealed still /></View><H1>Artık açılamıyor</H1></>;
  else if (step === 'invite') body = <><Pearl hue={3} size={128} /><H1>Sana bir şey bırakıldı</H1><Btn title="Doğrula" onPress={() => setStep('verify')} style={{ alignSelf: 'stretch' }} /></>;
  else if (step === 'verify') body = (
    <>
      <H1>Kod</H1>
      <T style={{ fontSize: 13, color: C.ink2 }}>Demo: <T style={{ fontSize: 13, fontWeight: '700' }}>{g.code}</T></T>
      <Input accessibilityLabel="Doğrulama kodu" value={code} onChangeText={v => { setCode(v.replace(/\D/g, '').slice(0, 6)); setErr(null); }} keyboardType="number-pad" maxLength={6} autoFocus
        style={{ alignSelf: 'center', width: 240, textAlign: 'center', fontSize: 22, letterSpacing: 8.8, fontVariant: ['tabular-nums'] }} />
      {!!err && <T style={{ fontSize: 14, color: C.danger }}>{err}</T>}
      <Btn title="Devam et" onPress={verify} style={{ alignSelf: 'stretch' }} />
    </>
  );
  else if (step === 'content') body = (
    <>
      <Bloom><View style={{ alignSelf: 'stretch', backgroundColor: C.fill1, borderRadius: 18, padding: 18 }}><BlocksView blocks={ver.blocks} textSize={19} textLine={27} /></View></Bloom>
      <Pressable accessibilityRole="button" onPress={() => { tick(); setReport(true); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}><T style={{ fontSize: 14, color: C.ink2 }}>Bildir</T></Pressable>
    </>
  );
  else if (s === 'scheduled') body = <><Pearl hue={0} size={128} sealed /><H1>Henüz değil</H1><P>{fmtLong(g.openAt)}</P></>;
  else body = (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Aç" onPress={open} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Pearl hue={0} size={128} sealed ready />
        <View pointerEvents="none" style={{ position: 'absolute', alignItems: 'center', top: 128 + 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="unlock" size={14} color={C.ink2} /><T style={{ fontSize: 13, fontWeight: '600', color: C.ink2 }}>Dokun ve aç</T></View>
        </View>
      </Pressable>
      <H1 style={{ marginTop: 18 }}>Hazır</H1>
    </>
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#07070B' }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,215,160,0.08)' }}>
        <Icon name="eye" size={15} color="#F1D2A0" />
        <T style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#F1D2A0' }}>Alıcı önizlemesi · DEMO</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Önizlemeyi kapat" onPress={() => { tick(); router.back(); }}
          style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
          <Icon name="close" size={18} />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 18, paddingHorizontal: 35, paddingVertical: 24, paddingBottom: 24 + insets.bottom }}>
        <Bloom key={step + s}><View style={{ alignItems: 'center', gap: 18, alignSelf: 'stretch' }}>{body}</View></Bloom>
      </ScrollView>
      {report && (
        <Sheet onClose={() => setReport(false)} label="Bildir">
          <SheetHead title="Bildirildi" sub="Demo" onClose={() => setReport(false)} />
          <Btn title="Tamam" kind="secondary" onPress={() => setReport(false)} />
        </Sheet>
      )}
    </View>
  );
}

function H1({ children, style }: { children: string; style?: object }) {
  return <T accessibilityRole="header" style={[{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6, textAlign: 'center' }, style]}>{children}</T>;
}
function P({ children }: { children: string }) {
  return <T style={{ fontSize: 15, lineHeight: 22, color: C.ink2, textAlign: 'center', maxWidth: 300 }}>{children}</T>;
}
/** v3 'bloom' / 'fade' between the recipient steps */
function Bloom({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const k = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { k.set(withTiming(1, { duration: 500, easing: SPRING })); }, [k]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, k.get() * 1.4), transform: [{ scale: 0.94 + 0.06 * k.get() }] }));
  return <Animated.View style={[{ alignSelf: 'stretch', alignItems: 'center' }, st]}>{children}</Animated.View>;
}
