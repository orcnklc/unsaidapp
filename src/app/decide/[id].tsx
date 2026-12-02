import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { DAY, keep, needsSupport, remind, seal, textOf } from '../../domain/rules.ts';
import { Btn, Star } from '../../ui/kit';
import { C } from '../../ui/theme';

/** After Bitti: where does it go? Every choice lands you back in your universe. */
export default function Decide() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update, remove, now: clock } = useStore();
  const u = get(id);
  const [mode, setMode] = useState<'main' | 'seal' | 'remind' | 'forget'>('main');
  if (!u) return null;
  const home = () => router.dismissTo('/');
  const now = clock();
  const t = textOf(u);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent', paddingHorizontal: 22 }}>
      <Text numberOfLines={3} style={{ color: C.ink2, fontSize: 17, textAlign: 'center', marginTop: 18 }}>“{t}”</Text>
      {needsSupport(t) && (
        <View style={{ marginTop: 14, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,215,160,0.09)' }}>
          <Text style={{ color: C.ink, fontWeight: '600' }}>Zor bir an mı?</Text>
          <Text style={{ color: C.ink2, marginTop: 2 }}>Kendini güvende hissetmiyorsan şimdi 112’yi arayabilirsin. Yalnız değilsin.</Text>
        </View>
      )}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Star size={14} glow={30} /></View>
      {mode === 'main' && (
        <View style={{ gap: 10, paddingBottom: 18 }}>
          <Btn title="Gizli tut" onPress={() => { update(keep(u, now)); home(); }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Mühürle" kind="secondary" style={{ flex: 1 }} onPress={() => setMode('seal')} />
            <Btn title="Hatırlat" kind="secondary" style={{ flex: 1 }} onPress={() => setMode('remind')} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Taslak kalsın" kind="secondary" style={{ flex: 1 }} onPress={home} />
            <Btn title="Unut" kind="danger" style={{ flex: 1 }} onPress={() => setMode('forget')} />
          </View>
          <Text style={{ color: C.ink3, fontSize: 12, textAlign: 'center' }}>Birine gönder ve Gökyüzü sonraki aşamalarda</Text>
        </View>
      )}
      {mode === 'seal' && (
        <View style={{ gap: 10, paddingBottom: 18 }}>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: '600' }}>Ne zamana kadar?</Text>
          <Text style={{ color: C.ink3 }}>O güne kadar sen de açamazsın. Erken açılmaz.</Text>
          {[[1, '1 gün'], [7, '7 gün'], [30, '30 gün']].map(([d, l]) => (
            <Btn key={l} title={String(l)} kind="secondary" onPress={() => { update(seal(u, now + Number(d) * DAY, now, { remind: true })); home(); }} />
          ))}
          <Btn title="Vazgeç" kind="secondary" onPress={() => setMode('main')} />
        </View>
      )}
      {mode === 'remind' && (
        <View style={{ gap: 10, paddingBottom: 18 }}>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: '600' }}>Sana ne zaman hatırlatalım?</Text>
          {[[1, 'Yarın'], [7, '1 hafta sonra']].map(([d, l]) => (
            <Btn key={l} title={String(l)} kind="secondary" onPress={() => { update(remind(u, now + Number(d) * DAY, now)); home(); }} />
          ))}
          <Btn title="Vazgeç" kind="secondary" onPress={() => setMode('main')} />
        </View>
      )}
      {mode === 'forget' && (
        <View style={{ gap: 10, paddingBottom: 18 }}>
          <Text style={{ color: C.ink, fontSize: 18, fontWeight: '600' }}>Unutulsun mu?</Text>
          <Text style={{ color: C.ink3 }}>Geri alınamaz.</Text>
          <Btn title="Unut" kind="danger" onPress={() => { remove(u.id); home(); }} />
          <Btn title="Vazgeç" kind="secondary" onPress={() => setMode('main')} />
        </View>
      )}
    </SafeAreaView>
  );
}
