import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { canSeeContent, isSealed, crack, sealReady, textOf } from '../../domain/rules.ts';
import { Btn, Muted, Star } from '../../ui/kit';
import { C } from '../../ui/theme';
import { useNoGalaxy } from '../../ui/sky/SkyContext';

const fmt = (t: number) => new Date(t).toLocaleString('tr-TR', { day:'numeric', month:'long', hour:'2-digit', minute:'2-digit' });

export default function UnsaidScreen() {
  useNoGalaxy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update, now: clock } = useStore();
  const u = get(id);
  if (!u) return null;
  const now = clock();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }}>
      <View style={{ paddingHorizontal: 16, height: 52, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityLabel="Geri" onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.ink, fontSize: 22 }}>‹</Text></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}><Muted>{isSealed(u) ? 'Mühürlü' : u.state === 'draft' ? 'Taslak · yalnızca sen' : 'Gizli · yalnızca sen'}</Muted></View>
        <View style={{ width: 44 }} />
      </View>
      {isSealed(u) ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
          <Star size={12} glow={34} />
          <Text style={{ color: C.ink, fontSize: 26, fontWeight: '300' }}>{sealReady(u, now) ? 'Zamanı geldi' : 'Mühürlü'}</Text>
          <Muted>{u.sealedUntil ? fmt(u.sealedUntil) : ''}</Muted>
          {sealReady(u, now) && <Btn title="Aç" onPress={() => update(crack(u, clock()))} style={{ alignSelf: 'stretch' }} />}
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 22, gap: 16 }}>
          <Muted>{fmt(u.createdAt)}</Muted>
          {canSeeContent(u) && <Text style={{ color: C.ink, fontSize: 28, lineHeight: 36, fontWeight: '300' }}>{textOf(u)}</Text>}
          {u.reminder?.state === 'scheduled' && <Muted>{`Hatırlatma · ${fmt(u.reminder.at)}`}</Muted>}
          {u.state === 'draft' && <Muted>Bu bir taslak. Düzenleme sonraki adımda geliyor.</Muted>}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
