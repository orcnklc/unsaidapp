import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { ui } from '../state/ui';
import { monthList } from '../domain/human.ts';
import { useFeedback } from '../ui/feedback';
import { feel } from '../ui/feel';
import { Icon } from '../ui/Icon';
import { Chip, IconBtn, T, tick } from '../ui/kit';
import { EASE } from '../ui/motion';
import { MiniGalaxy } from '../ui/human/MiniGalaxy';
import { PlusSheet } from '../ui/sheets/SenSheets';
import { useSky } from '../ui/sky/SkyContext';

const toSky = () => { if (router.canGoBack()) router.back(); else router.replace('/gokyuzu'); };

/** Zaman yolculuğu (Unsaid+): the sky as it was in each of the last twelve months. */
export default function Travel() {
  const { app, setApp, now } = useStore();
  const { hud } = useFeedback();
  const insets = useSafeAreaInsets();
  const sky = useSky();
  const [pending, setPending] = useState<{ key: string; label: string } | null>(null);
  const months = monthList(now());
  const go = (m: { key: string; label: string; now: boolean }) => {
    tick();
    if (m.now) { ui.set({ past: null }); sky.warp.set(0.022 * 1.4); feel('whoosh'); toSky(); return; }
    if (!app.plus) { setPending(m); return; }
    ui.set({ past: { key: m.key, label: m.label } }); sky.warp.set(0.022 * 2.6); feel('whoosh'); toSky();
  };
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}><IconBtn name="back" label="Geri" onPress={toSky} /></View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 + insets.bottom }}>
        <View style={{ alignItems: 'center', gap: 8, paddingTop: 4, paddingBottom: 22 }}>
          <MiniGalaxy k="hero" size={132} spin />
          <T accessibilityRole="header" style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>Zaman yolculuğu</T>
        </View>
        <View style={{ gap: 8 }}>
          {months.map((m, i) => <Row key={m.key} i={i} m={m} plus={app.plus} onPress={() => go(m)} />)}
        </View>
      </ScrollView>
      {pending && (
        <PlusSheet plus={app.plus} onClose={() => setPending(null)} onCancel={() => setPending(null)}
          onStart={() => {
            const m = pending; setApp(a => ({ ...a, plus: true })); setPending(null); feel('success'); hud('spark', 'Unsaid+ açıldı');
            setTimeout(() => { ui.set({ past: { key: m.key, label: m.label } }); sky.warp.set(0.022 * 2.6); toSky(); }, 900);
          }} />
      )}
    </View>
  );
}
function Row({ i, m, plus, onPress }: { i: number; m: { key: string; label: string; now: boolean }; plus: boolean; onPress(): void }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) p.set(withDelay(i * 35, withTiming(1, { duration: 500, easing: EASE }))); }, [i, reduce, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 14 }] }));
  return (
    <Animated.View style={st}>
      <Pressable accessibilityRole="button" accessibilityLabel={m.now ? 'Şimdi' : m.label} onPress={onPress}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(12,12,19,0.94)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
        <MiniGalaxy k={m.key} />
        <T style={{ flex: 1, fontSize: 16, fontWeight: '500' }}>{m.now ? 'Şimdi' : m.label}</T>
        {m.now || plus ? <Icon name="arrow" size={16} /> : <Chip center icon="lock" label="Plus" />}
      </Pressable>
    </Animated.View>
  );
}
