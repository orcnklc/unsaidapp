import Constants from 'expo-constants';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { Muted, Title } from '../../ui/kit';
import { C, R } from '../../ui/theme';
import { useNoGalaxy } from '../../ui/sky/SkyContext';

export default function Sen() {
  useNoGalaxy();
  const { items } = useStore();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent', padding: 20, gap: 14 }} edges={['top']}>
      <Title>Sen</Title>
      <View style={{ padding: 18, borderRadius: R.card, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, gap: 6 }}>
        <Text style={{ color: C.ink, fontSize: 16, fontWeight: '600' }}>Gizlilik</Text>
        <Muted>{`Her şey bu cihazda. ${items.length} Unsaid.`}</Muted>
        <Muted>Açılışta kilit (Face ID) sonraki adımda geliyor.</Muted>
      </View>
      <Muted>{`v${Constants.expoConfig?.version ?? '0'} · kendiliğinden güncellendi ✨`}</Muted>
    </SafeAreaView>
  );
}
