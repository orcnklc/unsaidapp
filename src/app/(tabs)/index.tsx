import { useEffect, useRef, useState } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { SPRING } from '../../ui/motion';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { dayKey, sealReady, todayPrompt } from '../../domain/rules.ts';
import { Board } from '../../ui/board/Board';
import { EntryList } from '../../ui/EntryList';
import { Icon } from '../../ui/Icon';
import { IconBtn, Seg, T, Void, tick } from '../../ui/kit';
import { C } from '../../ui/theme';
import { useSky } from '../../ui/sky/SkyContext';
import { ui, useUI } from '../../state/ui';
import { ZamanView } from '../../ui/ZamanView';


/** Senin evrenin: your own cluster of the sky, seen as a galaxy (board), a list, or in time (Zaman). Only you see it. */
export default function Evren() {
  const { items, ready, app, setApp, update, now: clock, get } = useStore();
  const insets = useSafeAreaInsets();
  const [headH, setHeadH] = useState(insets.top + 98);
  const now = clock();
  const view = app.view;
  const { quietUntil } = useUI();
  const { galaxy } = useSky();
  // the list and the empty state have no galaxy behind them
  useEffect(() => { if (view !== 'board' || !items.length) galaxy.set(null); }, [view, items.length, galaxy]);
  const sealsReady = items.some(u => sealReady(u, now));
  const showPrompt = items.length > 0 && view === 'board' && !sealsReady && app.promptDay !== dayKey(now) && quietUntil <= now;
  const open = (id: string) => router.push(`/unsaid/${id}`);

  const chrome = (
    <View onLayout={e => setHeadH(e.nativeEvent.layout.height)} pointerEvents="box-none" style={{ paddingTop: insets.top }}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View>
          <T accessibilityRole="header" style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.56 }}>Senin evrenin</T>
          {/* this is a corner of the same sky, but nobody else can ever see it */}
          <View accessible accessibilityLabel="Yalnızca sen görürsün." style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
            <Icon name="lock" size={11} color={C.ink3} />
            <T style={{ fontSize: 12, color: C.ink3 }}>Yalnızca sen görürsün</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn name="search" label="Ara" onPress={() => router.push('/search')} />
          <IconBtn name="globe" label="Gökyüzüne çık" onPress={() => { tick(); ui.set({ fromMine: true }); router.navigate('/gokyuzu'); }} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Seg label="Görünüm" value={view} onChange={v => setApp(a => ({ ...a, view: v }))} options={[{ k: 'board', label: 'Harita', icon: 'orbs' }, { k: 'list', label: 'Liste', icon: 'list' }, { k: 'zaman', label: 'Zaman', icon: 'clock' }]} />
        <Count n={items.length} />
      </View>
    </View>
  );

  if (ready && !items.length) {
    return (
      <View style={{ flex: 1 }}>
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 28, paddingBottom: 40 }}>
          <Void onPress={() => router.push('/compose')} />
          <T style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.6, textAlign: 'center' }}>Söylenemeyen ne var?</T>
          {/* a place that already looks like writing: one tap and the keyboard is up */}
          <Pressable accessibilityRole="button" accessibilityLabel={`İlk Unsaid’ini yaz. ${todayPrompt(now)}`}
            onPress={() => { tick(); router.push({ pathname: '/compose', params: { prompt: todayPrompt(now) } }); }}
            style={({ pressed }) => ({ alignSelf: 'stretch', marginTop: 6, minHeight: 64, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 12,
              backgroundColor: pressed ? C.fill2 : C.fill1, borderWidth: 1, borderColor: C.hair, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Icon name="pen" size={18} color={C.ink2} />
            <T numberOfLines={2} style={{ flex: 1, fontSize: 16, lineHeight: 21, color: C.ink2 }}>{todayPrompt(now)}</T>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="lock" size={12} color={C.ink3} />
            <T style={{ fontSize: 13, color: C.ink3 }}>Yalnızca sen görürsün. Sonra ne olacağına sen karar verirsin.</T>
          </View>
        </View>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>{chrome}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {view === 'board' && ready && (
        <Board list={items} now={now} camera={app.camera} hintSeen={app.hintSeen}
          onOpen={id => router.push({ pathname: '/unsaid/[id]', params: { id, via: 'board' } })}
          onMove={(id, pos) => { const u = get(id); if (u) update({ ...u, pos }); }}
          onCam={c => setApp(a => ({ ...a, camera: c }))}
          onHintSeen={() => setApp(a => ({ ...a, hintSeen: true }))}
          onToHuman={() => { ui.set({ fromMine: true }); router.navigate('/gokyuzu'); }} photoPreviews={app.settings.photoPreviews} />
      )}
      {view === 'list' && <EntryList list={items} now={now} onOpen={open} top={headH} />}
      {view === 'zaman' && <ZamanView top={headH} />}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        {view === 'board' && <LinearGradient pointerEvents="none" colors={['rgba(5,5,9,0.9)', 'rgba(5,5,9,0.9)', 'rgba(5,5,9,0)']} locations={[0, 0.58, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: headH + 26 }} />}
        {view !== 'board' && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: headH, backgroundColor: 'rgba(5,5,9,0.9)' }} />}
        {chrome}
        {sealsReady && view !== 'zaman' && (
          <Pressable accessibilityRole="button" accessibilityLabel="Açılmaya hazır bir mühür var. Zaman’a git."
            onPress={() => { tick(); setApp(a => ({ ...a, view: 'zaman' })); }}
            style={({ pressed }) => ({ alignSelf: 'center', marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 12, backgroundColor: pressed ? C.fill2 : 'rgba(190,175,255,0.12)', borderWidth: 1, borderColor: C.hair })}>
            <Icon name="unlock" size={14} color={C.ink} />
            <T style={{ fontSize: 13, fontWeight: '600' }}>Açılmaya hazır bir mühür var</T>
          </Pressable>
        )}
        {showPrompt && (
          <View style={{ marginHorizontal: 14, marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingLeft: 8, paddingRight: 6, borderRadius: 16, backgroundColor: C.glass, borderWidth: 1, borderColor: C.hair }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Bugünün sorusu: ${todayPrompt(now)}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}
              onPress={() => { tick(); setApp(a => ({ ...a, promptDay: dayKey(now) })); router.push({ pathname: '/compose', params: { prompt: todayPrompt(now) } }); }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name="pen" size={18} /></View>
              <T style={{ flex: 1, fontSize: 15, fontWeight: '500', lineHeight: 18 }}>{todayPrompt(now)}</T>
            </Pressable>
            <IconBtn name="close" label="Bugünlük gizle" onPress={() => setApp(a => ({ ...a, promptDay: dayKey(now) }))} style={{ backgroundColor: 'transparent' }} />
          </View>
        )}
      </View>
    </View>
  );
}

/** "11 Unsaid": when a new one arrives the number gives a small hop, in time with the star's pop */
function Count({ n }: { n: number }) {
  const reduce = useReducedMotion();
  const prev = useRef(n), k = useSharedValue(0);
  useEffect(() => {
    if (n > prev.current && !reduce) k.set(withDelay(420, withSequence(withTiming(1, { duration: 160, easing: SPRING }), withTiming(0, { duration: 320, easing: SPRING }))));
    prev.current = n;
  }, [n, reduce, k]);
  const st = useAnimatedStyle(() => ({ opacity: 0.75 + 0.25 * k.get(), transform: [{ scale: 1 + 0.16 * k.get() }] }));
  return <Animated.View style={[{ transformOrigin: 'right center' }, st]}><T style={{ fontSize: 13, color: C.ink3 }}>{`${n} Unsaid`}</T></Animated.View>;
}
