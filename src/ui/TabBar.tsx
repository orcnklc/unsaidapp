import { Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { C } from './theme';

const TABS: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'orbs', label: 'Evren' },
  zaman: { icon: 'clock', label: 'Zaman' },
  gokyuzu: { icon: 'globe', label: 'Gökyüzü' },
  sen: { icon: 'user', label: 'Sen' },
};

/** The floating glass bar from v3: four icons, a white star in the middle that opens the writing sheet. */
export function TabBar({ state, navigateToTab, insets, dot }: BottomTabBarProps & { dot?: string }) {
  const active = state.routes[state.index]?.name;
  const tab = (name: string) => {
    const r = state.routes.find(x => x.name === name); const t = TABS[name];
    if (!r || !t) return null;
    const on = active === name;
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }}
        onPress={() => { if (!on) { void Haptics.selectionAsync().catch(() => {}); navigateToTab(r.key); } }}
        style={({ pressed }) => [s.tab, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
        <View style={{ transform: [{ translateY: on ? -2 : 0 }, { scale: on ? 1.1 : 1 }] }}>
          <Icon name={t.icon} size={22} color={on ? '#fff' : 'rgba(255,255,255,0.38)'} />
        </View>
        {on && <View style={s.ind} />}
        {dot === name && <View style={s.dot} />}
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: 10 + Math.max(0, insets.bottom - 14) }]}>
      <View style={s.bar}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.glass }]} />
        {tab('index')}
        {tab('zaman')}
        <View style={{ width: 78 }} />
        {tab('gokyuzu')}
        {tab('sen')}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Yeni bir Unsaid yaz"
        onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); router.push('/compose'); }}
        style={({ pressed }) => [s.ring, { transform: [{ scale: pressed ? 0.88 : 1 }] }]}>
        <View style={s.fab}><Icon name="spark" size={22} color={C.onWhite} /></View>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: { alignSelf: 'stretch', height: 64, borderRadius: 22, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, borderWidth: 1, borderColor: C.hair },
  tab: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' },
  ind: { position: 'absolute', bottom: 7, width: 16, height: 2, borderRadius: 2, backgroundColor: '#fff' },
  dot: { position: 'absolute', top: 9, left: '50%', marginLeft: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  ring: { position: 'absolute', top: -12, width: 66, height: 66, borderRadius: 33, backgroundColor: '#050509', alignItems: 'center', justifyContent: 'center' },
  fab: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#fff', shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 10 },
  },
});
