import { Tabs } from 'expo-router/js-tabs';
import { useStore } from '../../state/store';
import { sealReady } from '../../domain/rules.ts';
import { TabBar } from '../../ui/TabBar';

/** Three doors: the sky (your own universe is a cluster in it), write, you. Your own universe is where the app opens. */
export default function TabsLayout() {
  const { items, now } = useStore();
  const ready = items.some(u => sealReady(u, now()));
  return (
    <Tabs tabBar={p => <TabBar {...p} dot={ready ? 'sky' : undefined} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: 'Senin evrenin' }} />
      <Tabs.Screen name="gokyuzu" options={{ title: 'Gökyüzü' }} />
      <Tabs.Screen name="sen" options={{ title: 'Sen' }} />
    </Tabs>
  );
}
