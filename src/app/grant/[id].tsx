import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Share as RNShare, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { fmtDT } from '../../domain/format.ts';
import { GRANT_LABEL, deliverAt, grantState, isSealed, revokeGrant } from '../../domain/rules.ts';
import { inviteText, versionName } from '../../domain/share.ts';
import { LIVE } from '../../config';
import { revokeSending } from '../../net/send';
import { useFeedback } from '../../ui/feedback';
import { Form, Summary } from '../../ui/form';
import { Icon } from '../../ui/Icon';
import { Btn, Chip, IconBtn, T } from '../../ui/kit';
import { SPRING } from '../../ui/motion';
import { Pearl } from '../../ui/Pearl';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

/** One sending: what went, when it arrives and opens, the invitation text, and the way to take it back. */
export default function Grant() {
  useNoGalaxy();
  const { id, g: gid } = useLocalSearchParams<{ id: string; g: string }>();
  const { get, update, now } = useStore();
  const { toast } = useFeedback();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [sheet, setSheet] = useState(false);
  // v3 'bloom': the screen opens out of the middle
  const k = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { k.set(withTiming(1, { duration: 500, easing: SPRING })); }, [k]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, k.get() * 1.4), transform: [{ scale: 0.94 + 0.06 * k.get() }] }));

  const u = get(id); const g = u?.shares.find(x => x.id === gid);
  if (!u || !g) return null;
  const t = now(), s = grantState(g, t);
  const invite = g.url ? (g.openAt > deliverAt(g) + 60e3 ? `Sana bir şey bıraktım. ${fmtDT(g.openAt)} sonrasında açabilirsin.\n${g.url}` : `Sana bir şey bıraktım.\n${g.url}`) : inviteText(g);
  const revoke = async () => {
    if (g.sid) { try { await revokeSending(g.sid); } catch { toast('İptal edilemedi. İnternet bağlantını kontrol edip yeniden dene.'); return; } }
    update(revokeGrant(u, g.id, now())); setSheet(false); toast('Erişim iptal edildi.');
  };
  const live = s === 'queued' || s === 'scheduled' || s === 'available';

  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, st]}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri" onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center tone="sand" label={LIVE ? 'Gönderim' : 'Gönderim · DEMO'} /></View>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 + insets.bottom }}>
        <Form>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Pearl hue={3} size={60} still />
            <View style={{ gap: 6, flex: 1 }}>
              <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>{g.recipient || 'Adsız alıcı'}</T>
              <Chip tone={s === 'available' ? 'sage' : s === 'scheduled' || s === 'queued' ? 'sand' : 'default'} label={GRANT_LABEL[s]} />
            </View>
          </View>
          <Summary rows={[
            ['Gönderilen', `${versionName(g.versionSeq)} (sabit)`],
            ['Ulaşma', deliverAt(g) <= g.createdAt + 60e3 ? 'Hemen' : fmtDT(deliverAt(g))],
            ['Açılış', g.openAt <= deliverAt(g) + 60e3 ? 'Ulaşınca' : fmtDT(g.openAt)],
            ['Bitiş', g.expiry ? fmtDT(g.expiry) : 'Süresiz'],
            ['Nasıl', g.mode === 'copy' ? 'Linki sen iletiyorsun' : 'Unsaid haber veriyor'],
            ['Oluşturuldu', fmtDT(g.createdAt)],
          ]} />
          {g.mode === 'copy' ? (
            <View style={{ gap: 10 }}>
              <View style={{ backgroundColor: C.fill1, borderRadius: 18, padding: 18 }}><T selectable style={{ fontSize: 15, lineHeight: 22 }}>{invite}</T></View>
              {g.url && live && <Btn title="Linki gönder" icon="send" onPress={() => { void RNShare.share({ message: invite }).catch(() => {}); }} />}
              <Btn title="Metni kopyala" icon="copy" kind="secondary" onPress={() => { void Clipboard.setStringAsync(invite).then(() => toast('Kopyalandı.')).catch(() => toast('Kopyalanamadı.')); }} />
            </View>
          ) : <Chip tone="sand" icon="bell" label={s === 'queued' ? `${fmtDT(deliverAt(g))} haber verilecek` : 'Haber verildi'} />}
          {isSealed(u)
            ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 14, backgroundColor: C.fill1 }}><Icon name="lock" size={16} /><T style={{ fontSize: 15 }}>Mühürlü</T></View>
            : <Btn title="Alıcı gözüyle" icon="eye" kind="secondary" onPress={() => { if (g.url) void Linking.openURL(g.url); else router.push({ pathname: '/recip/[id]', params: { id: u.id, g: g.id } }); }} />}
          {live && <Btn title="Erişimi iptal et" kind="secondary" onPress={() => setSheet(true)} />}
        </Form>
      </ScrollView>
      {sheet && (
        <Sheet onClose={() => setSheet(false)} label="İptal onayı">
          <SheetHead title="İptal edilsin mi?" sub="Görülen kopyalar geri alınamaz." onClose={() => setSheet(false)} />
          <View style={{ gap: 10 }}>
            <Btn title="Erişimi iptal et" kind="danger" onPress={() => void revoke()} />
            <Btn title="Vazgeç" kind="secondary" onPress={() => setSheet(false)} />
          </View>
        </Sheet>
      )}
    </Animated.View>
  );
}
