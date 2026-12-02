import { router } from 'expo-router';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { isSealed, textOf } from '../../domain/rules.ts';
import { Muted, Star } from '../../ui/kit';
import { C } from '../../ui/theme';

/** Your universe: every Unsaid is a point of light on a slow spiral, newest at the centre. */
export default function Evren() {
  const { items, ready } = useStore();
  const { width, height } = useWindowDimensions();
  const list = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const cx = width / 2, cy = height * 0.42;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: C.ink, fontSize: 24, fontWeight: '300', letterSpacing: 4 }}>unsaid.</Text>
        <Muted>{`${items.length} Unsaid`}</Muted>
      </View>
      <View style={{ flex: 1 }}>
        {ready && !list.length && (
          <View style={{ position: 'absolute', left: 0, right: 0, top: cy - 120, alignItems: 'center', gap: 18 }}>
            <Pressable accessibilityLabel="Yazmaya başla" onPress={() => router.push('/compose')} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 34, color: '#0B0B12', marginTop: -2 }}>+</Text>
            </Pressable>
            <Text style={{ color: C.ink, fontSize: 24, fontWeight: '500' }}>Söylenemeyen ne var?</Text>
          </View>
        )}
        {list.map((u, i) => {
          const a = i * 2.4, r = 26 + Math.sqrt(i) * 46;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9;
          const label = isSealed(u) ? 'Mühürlü' : u.state === 'draft' ? 'Taslak' : textOf(u).slice(0, 18);
          return (
            <Pressable key={u.id} accessibilityLabel={label} onPress={() => router.push(`/unsaid/${u.id}`)} style={{ position: 'absolute', left: x - 30, top: y - 30, width: 60, alignItems: 'center' }}>
              <Star size={i === 0 ? 9 : 6} glow={i === 0 ? 16 : 11} />
              <Text numberOfLines={1} style={{ color: C.ink3, fontSize: 10, marginTop: -6 }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!list.length && (
        <Pressable accessibilityLabel="Yeni bir Unsaid yaz" onPress={() => router.push('/compose')} style={{ position: 'absolute', alignSelf: 'center', bottom: 18, width: 62, height: 62, borderRadius: 31, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 30, color: '#0B0B12', marginTop: -2 }}>+</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}
