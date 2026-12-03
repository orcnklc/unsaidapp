import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../state/store';
import { syncNotifications, onNotificationOpen } from '../state/notify';
import { dueReminders, sealReady } from '../domain/rules.ts';
import { receivedLights } from '../domain/human.ts';
import { IconBtn, T, tick } from './kit';
import { SPRING } from './motion';
import { C } from './theme';

type B = { id: string; kind: 'ready' | 'remind' | 'light'; k: number };
const QUIET = ['/compose', '/decide', '/write', '/reflect'];

/**
 * While the app is open: every 10 s (as in v3) reminders that are due fire, and a seal that has
 * just become ready is announced once, with a banner that slides in from the top.
 * Also keeps the phone's scheduled notifications in line with your Unsaids.
 */
export function BannerHost() {
  const { items, ready, app, setApp, updateMany, now } = useStore();
  const path = usePathname();
  const [b, setB] = useState<B | null>(null);
  const state = useRef({ items, app, path });
  useEffect(() => { state.current = { items, app, path }; }, [items, app, path]);

  useEffect(() => { if (ready) void syncNotifications(items, now()); }, [items, ready, now]);
  useEffect(() => onNotificationOpen(id => router.push({ pathname: '/unsaid/[id]', params: { id } })), []);

  useEffect(() => {
    if (!ready) return;
    const check = () => {
      const { items: list, app: a, path: p } = state.current;
      if (QUIET.some(q => p.startsWith(q))) return;
      const t = now();
      const fired = dueReminders(list, t);
      if (fired.length) updateMany(fired);
      const readyNew = list.find(u => sealReady(u, t) && !a.notified.includes(u.id));
      if (readyNew && !fired.length) {
        setApp(x => ({ ...x, notified: [...x.notified, readyNew.id] }));
        setB({ id: readyNew.id, kind: 'ready', k: Date.now() }); return;
      }
      // lights reach you in hourly batches; the first time anything arrives: "Biri, seni anladı."
      const lit = !fired.length && list.find(u => receivedLights(u, t).length && !a.notified.includes('l_' + u.id));
      if (lit) { setApp(x => ({ ...x, notified: [...x.notified, 'l_' + lit.id] })); setB({ id: lit.id, kind: 'light', k: Date.now() }); return; }
      if (fired.length) setB({ id: fired[fired.length - 1].id, kind: 'remind', k: Date.now() });
    };
    check();
    const iv = setInterval(check, 10000);
    return () => clearInterval(iv);
  }, [ready, now, setApp, updateMany, items.length, app.clockOffset]);

  return b ? <Banner key={b.k} b={b} onClose={() => setB(null)} /> : null;
}

function Banner({ b, onClose }: { b: B; onClose(): void }) {
  const insets = useSafeAreaInsets();
  const off = -(insets.top + 100);
  const y = useSharedValue(off), o = useSharedValue(0);
  const hide = () => { y.set(withTiming(off, { duration: 400 })); o.set(withTiming(0, { duration: 400 })); setTimeout(onClose, 400); };
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    y.set(withTiming(0, { duration: 500, easing: SPRING })); o.set(withTiming(1, { duration: 250 }));
    const t = setTimeout(hide, 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const st = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateY: y.get() }] }));
  const ready = b.kind === 'ready';
  return (
    <Animated.View accessibilityRole="alert" style={[{ position: 'absolute', zIndex: 70, top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingLeft: 12, paddingRight: 6, borderRadius: 16, backgroundColor: 'rgba(16,16,24,0.9)', borderWidth: 1, borderColor: C.hair, shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 22, shadowOffset: { width: 0, height: 18 } }, st]}>
      <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: '#000', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontSize: 20, fontWeight: '700', letterSpacing: -1 }}>u</T>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={{ fontSize: 14, fontWeight: '600' }}>unsaid</T>
        <T style={{ fontSize: 14 }}>{ready ? 'Bir Unsaid’in açılmaya hazır.' : b.kind === 'light' ? 'Biri, seni anladı.' : 'Dönmek istediğin bir Unsaid var.'}</T>
      </View>
      <Pressable accessibilityRole="button" onPress={() => { tick(); onClose(); if (b.kind === 'light') router.push({ pathname: '/felt', params: { tab: 'in' } }); else router.push({ pathname: '/unsaid/[id]', params: { id: b.id } }); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
        <T style={{ fontSize: 15, fontWeight: '600' }}>{ready ? 'Aç' : b.kind === 'light' ? 'Gör' : 'Göster'}</T>
      </Pressable>
      <IconBtn name="close" label="Kapat" onPress={hide} />
    </Animated.View>
  );
}
