import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { isSealed, textOf } from '../../domain/rules.ts';
import { IconBtn, Seg, Star, T, Void } from '../../ui/kit';
import { useSky } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';

/** Evren: your own galaxy. Header from v3; the pan/zoom board comes in the next step. */
export default function Evren() {
  const { items, ready } = useStore();
  const { width, height } = useWindowDimensions();
  const { galaxy } = useSky();
  const [view, setView] = useState<'board' | 'list'>('board');
  const list = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const cx = width / 2, cy = height * 0.45;

  // your galaxy glows behind the board only once there is something in it
  useFocusEffect(useCallback(() => {
    galaxy.value = items.length && view === 'board' ? { kind: 'me', x: cx, y: cy, z: 0.34, a: 1 } : null;
    return () => { galaxy.value = null; };
  }, [items.length, view, cx, cy, galaxy]));

  return (
    <View style={{ flex: 1 }}>
      {ready && !list.length && (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 28, paddingBottom: 40 }}>
          <Void onPress={() => router.push('/compose')} />
          <T style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.6, textAlign: 'center' }}>Söylenemeyen ne var?</T>
        </View>
      )}
      {view === 'board' && list.map((u, i) => {
        const a = i * 2.39996, r = 26 + Math.sqrt(i) * 46;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9;
        const label = isSealed(u) ? 'Mühürlü' : u.state === 'draft' ? 'Taslak' : textOf(u).slice(0, 18);
        return (
          <Pressable key={u.id} accessibilityLabel={label} onPress={() => router.push(`/unsaid/${u.id}`)} style={{ position: 'absolute', left: x - 34, top: y - 30, width: 68, alignItems: 'center' }}>
            <Star size={i === 0 ? 8 : 6} glow={i === 0 ? 14 : 10} />
            <T numberOfLines={1} style={{ color: C.ink3, fontSize: 10, marginTop: -6 }}>{label}</T>
          </Pressable>
        );
      })}
      {view === 'list' && (
        <View style={{ position: 'absolute', top: 130, left: 16, right: 16, gap: 6 }}>
          {list.map(u => (
            <Pressable key={u.id} onPress={() => router.push(`/unsaid/${u.id}`)} style={{ minHeight: 64, borderRadius: 18, backgroundColor: C.fill1, paddingHorizontal: 16, justifyContent: 'center' }}>
              <T numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>{isSealed(u) ? 'Mühürlü Unsaid' : textOf(u) || 'Boş taslak'}</T>
              <T style={{ fontSize: 13, color: C.ink3, marginTop: 2 }}>{u.state === 'draft' ? 'Taslak' : isSealed(u) ? 'Mühürlü' : 'Gizli'}</T>
            </Pressable>
          ))}
        </View>
      )}
      <SafeAreaView edges={['top']} pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T style={{ fontSize: 22, fontWeight: '300', letterSpacing: 3.5 }}>unsaid.</T>
          <IconBtn name="search" label="Ara" />
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Seg label="Görünüm" value={view} onChange={setView} options={[{ k: 'board', label: 'Evren', icon: 'orbs' }, { k: 'list', label: 'Liste', icon: 'list' }]} />
          <T style={{ fontSize: 13, color: C.ink3 }}>{`${items.length} Unsaid`}</T>
        </View>
      </SafeAreaView>
    </View>
  );
}
