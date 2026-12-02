import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Muted, Star, Title } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function Gokyuzu() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent', padding: 20 }} edges={['top']}>
      <Title>Gökyüzü</Title>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <Star size={8} glow={22} />
        <Muted>Gökyüzü kapalı betada açılacak.</Muted>
      </View>
    </SafeAreaView>
  );
}
