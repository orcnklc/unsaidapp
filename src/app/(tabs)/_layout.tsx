import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../ui/TabBar';

/** Three doors: the sky (your own universe is a cluster in it), write, you. Your own universe is where the app opens. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={p => <TabBar {...p} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
      <Tabs.Screen name="index" options={{ title: 'Senin evrenin' }} />
      <Tabs.Screen name="gokyuzu" options={{ title: 'Gökyüzü' }} />
      <Tabs.Screen name="sen" options={{ title: 'Sen' }} />
    </Tabs>
  );
}
