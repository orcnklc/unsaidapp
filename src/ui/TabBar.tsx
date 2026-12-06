import { Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';
import { T } from './kit';
import { ui } from '../state/ui';
import { C } from './theme';

/** Two doors and the star: the sky (your own universe is one cluster in it, so both screens light the same door) and you. */
const TABS: Record<string, { icon: IconName; label: string; routes: string[]; to: string }> = {
  sky: { icon: 'globe', label: 'Gökyüzü', routes: ['index', 'gokyuzu'], to: 'gokyuzu' },
  sen: { icon: 'user', label: 'Sen', routes: ['sen'], to: 'sen' },
};

/** The floating glass bar: the sky, a white star in the middle that opens the writing sheet, you. */
export function TabBar({ state, navigateToTab, insets, dot }: BottomTabBarProps & { dot?: string }) {
  const active = state.routes[state.index]?.name ?? '';
  const tab = (name: string) => {
    const t = TABS[name]; const r = t && state.routes.find(x => x.name === t.to);
    if (!r || !t) return null;
    const on = t.routes.includes(active);
    // from inside your universe, the sky door zooms you out into the sky
    const go = active !== t.to && !(name === 'sky' && active === 'gokyuzu');
    return (
      <Pressable key={name} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }}
        onPress={() => { if (go) { void Haptics.selectionAsync().catch(() => {}); if (active === 'index' && t.to === 'gokyuzu') ui.set({ fromMine: true }); navigateToTab(r.key); } }}
        style={({ pressed }) => [s.tab, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
        <View style={{ transform: [{ translateY: on ? -2 : 0 }, { scale: on ? 1.1 : 1 }] }}>
          <Icon name={t.icon} size={22} color={on ? '#fff' : 'rgba(255,255,255,0.38)'} />
        </View>
        <T style={{ fontSize: 10.5, fontWeight: '600', marginTop: 3, color: on ? '#fff' : 'rgba(255,255,255,0.45)' }}>{t.label}</T>
        {dot === name && <View style={s.dot} />}
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: 10 + Math.max(0, insets.bottom - 14) }]}>
      <View style={s.bar}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: C.glass }]} />
        {tab('sky')}
        <View style={{ width: 92 }} />
        {tab('sen')}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Yeni bir Unsaid yaz"
        onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); router.push(active === 'gokyuzu' ? { pathname: '/compose', params: { sky: '1', th: ui.get().skyHere ?? '' } } : '/compose'); }}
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
  dot: { position: 'absolute', top: 6, left: '50%', marginLeft: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent },
  ring: { position: 'absolute', top: -12, width: 66, height: 66, borderRadius: 33, backgroundColor: '#050509', alignItems: 'center', justifyContent: 'center' },
  fab: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#fff', shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 10 },
  },
});
