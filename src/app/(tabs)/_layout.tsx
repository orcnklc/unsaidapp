import { Tabs } from 'expo-router/js-tabs';
import { useStore } from '../../state/store';
import { sealReady } from '../../domain/rules.ts';
import { TabBar } from '../../ui/TabBar';

export default function TabsLayout() {
  const { items, now } = useStore();
  const ready = items.some(u => sealReady(u, now()));
  return (
    <Tabs tabBar={p => <TabBar {...p} dot={ready ? 'zaman' : undefined} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: 'Evren' }} />
      <Tabs.Screen name="zaman" options={{ title: 'Zaman' }} />
      <Tabs.Screen name="gokyuzu" options={{ title: 'Gökyüzü' }} />
      <Tabs.Screen name="sen" options={{ title: 'Sen' }} />
    </Tabs>
  );
}
