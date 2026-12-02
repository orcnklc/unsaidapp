import { Tabs } from 'expo-router/js-tabs';
import { Text, type ColorValue } from 'react-native';
import { C } from '../../ui/theme';

const icon = (glyph: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line }, tabBarActiveTintColor: C.ink, tabBarInactiveTintColor: C.ink3, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Evren', tabBarIcon: icon('✦') }} />
      <Tabs.Screen name="zaman" options={{ title: 'Zaman', tabBarIcon: icon('◷') }} />
      <Tabs.Screen name="gokyuzu" options={{ title: 'Gökyüzü', tabBarIcon: icon('◎') }} />
      <Tabs.Screen name="sen" options={{ title: 'Sen', tabBarIcon: icon('○') }} />
    </Tabs>
  );
}
