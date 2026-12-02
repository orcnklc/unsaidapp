import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { isSealed, sealReady } from '../../domain/rules.ts';
import { Muted, Title } from '../../ui/kit';
import { C, R } from '../../ui/theme';
import { useNoGalaxy } from '../../ui/sky/SkyContext';

const left = (ms: number) => { const d = Math.floor(ms / 86_400_000); const h = Math.floor(ms / 3_600_000) % 24; return d ? `${d} gün` : `${h} sa`; };

export default function Zaman() {
  useNoGalaxy();
  const { items, now: clock } = useStore();
  const now = clock();
  const ready = items.filter(u => sealReady(u, now));
  const sealed = items.filter(u => isSealed(u) && !sealReady(u, now)).sort((a, b) => (a.sealedUntil ?? 0) - (b.sealedUntil ?? 0));
  const rems = items.filter(u => u.reminder?.state === 'scheduled' && u.reminder.at > now);
  const Row = ({ id, title, sub }: { id: string; title: string; sub: string }) => (
    <Pressable onPress={() => router.push(`/unsaid/${id}`)} style={{ padding: 16, borderRadius: R.card, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: C.ink, fontSize: 16 }}>{title}</Text><Muted>{sub}</Muted>
    </Pressable>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Title>Zaman</Title>
        <Text style={{ color: C.ink, fontSize: 20, marginTop: 8 }}>Sana dönecekler</Text>
        {ready.map(u => <Row key={u.id} id={u.id} title="Zamanı geldi" sub="Aç" />)}
        {sealed.map(u => <Row key={u.id} id={u.id} title="Mühürlü Unsaid" sub={left((u.sealedUntil ?? now) - now)} />)}
        {rems.map(u => <Row key={u.id} id={u.id} title="Hatırlatma" sub={left((u.reminder?.at ?? now) - now)} />)}
        {!ready.length && !sealed.length && !rems.length && <Muted>Mühürlü bir şeyin yok.</Muted>}
        <View style={{ height: 16 }} />
        <Text style={{ color: C.ink, fontSize: 20 }}>Başkalarına gidecekler</Text>
        <Muted>Birine gönder bir sonraki aşamada geliyor.</Muted>
      </ScrollView>
    </SafeAreaView>
  );
}
