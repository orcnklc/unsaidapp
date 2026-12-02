import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { curVersion, isSealed, publish, redact, textOfBlocks } from '../../domain/rules.ts';
import { oneLine } from '../../domain/human.ts';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { feel } from '../../ui/feel';
import { Btn, Chip, IconBtn, T } from '../../ui/kit';
import { EASE, SPRING } from '../../ui/motion';
import { Pearl } from '../../ui/Pearl';
import { Check } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C } from '../../ui/theme';
import { WordMirror, type WordMirrorRef } from '../../ui/WordMirror';

/** Gökyüzüne bırak: only the words, with names, links and numbers hidden; nobody sees who wrote it. */
export default function Public() {
  useNoGalaxy();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { get, update, now } = useStore();
  const { hud, toast } = useFeedback();
  const fx = useFX();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'gather' | 'launch'>('idle');
  const mirror = useRef<WordMirrorRef>(null);
  const bubble = useRef<ComponentRef<typeof View>>(null);
  const [center, setCenter] = useState<{ x: number; y: number } | null>(null);
  const enter = useSharedValue(reduce ? 1 : 0), fade = useSharedValue(1);
  useEffect(() => { enter.set(withTiming(1, { duration: 420, easing: EASE })); }, [enter]);
  const st = useAnimatedStyle(() => ({ opacity: enter.get(), transform: [{ translateX: (1 - enter.get()) * 34 }] }));
  const quoteSt = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ scale: 0.92 + 0.08 * fade.get() }] }));

  const u = get(id);
  useEffect(() => { if (u && isSealed(u)) { toast('Mühürlüyken paylaşılamaz.'); router.back(); } }, [u, toast]);
  if (!u) return null;
  const txt = textOfBlocks(curVersion(u)?.blocks ?? []);
  const red = oneLine(redact(txt));

  const send = () => {
    if (!consent) return;
    feel('light');
    const done = () => { update(publish(u, txt, now())); router.back(); hud('globe', 'Gönderildi'); };
    if (reduce || !bubble.current || !mirror.current) { done(); return; }
    bubble.current.measureInWindow((bx, by, bw, bh) => {
      const cx = bx + bw / 2, cy = by + bh / 2;
      mirror.current!.measure(words => {
        fx.condenseStart(words, { fontSize: 24, lineHeight: 30, color: C.ink });
        fade.set(withTiming(0, { duration: 300 })); setPhase('gather');
        setTimeout(() => {
          const T = fx.condenseTo(cx, cy) || 620;
          setTimeout(() => { setCenter({ x: cx, y: cy }); setPhase('launch'); feel('pop'); fx.burst('sparkle', cx, cy, { n: 20 }); }, Math.max(0, T - 160));
          setTimeout(() => { feel('whoosh'); fx.burst('rise', cx, cy, { n: 36, w: 70, h: 70 }); }, T + 520);
          setTimeout(done, T + 1250);
        }, 30);
      }, H);
    });
  };

  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, st]}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="close" label="Kapat" onPress={() => router.back()} />
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center icon="globe" label="Gökyüzü · DEMO" /></View>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, gap: 22 }}>
        <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>Gökyüzüne bırak</T>
        {txt ? (
          <>
            <View ref={bubble} style={{ paddingVertical: 24, paddingHorizontal: 8, alignItems: 'center' }}>
              <Animated.View style={quoteSt}>
                <View>
                  <T style={{ fontSize: 24, lineHeight: 30, fontWeight: '300', textAlign: 'center' }}>{red}</T>
                  <WordMirror ref={mirror} text={red} fontSize={24} lineHeight={30} />
                </View>
                <T style={{ fontSize: 13, color: C.ink3, marginTop: 12, textAlign: 'center' }}>Biri, bir yerlerde.</T>
              </Animated.View>
            </View>
            {redact(txt) !== txt && <Chip tone="slate" icon="shield" label="Kişisel bilgiler gizlendi" />}
            <Check on={consent} onChange={setConsent}><T style={{ fontSize: 15 }}>Herkes okuyabilir. Adın görünmez.</T></Check>
          </>
        ) : <T style={{ color: C.ink2 }}>Yalnızca yazı bırakılabilir.</T>}
      </ScrollView>
      {!!txt && (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14 + insets.bottom }}>
          <Btn title="Gökyüzüne gönder" disabled={!consent || phase !== 'idle'} onPress={send} />
        </View>
      )}
      {phase === 'launch' && center && <Rise x={center.x} y={center.y - insets.top} H={H} />}
    </Animated.View>
  );
}

/** the gathered words become a star that squats, then shoots up into the sky */
function Rise({ x, y, H }: { x: number; y: number; H: number }) {
  const a = useSharedValue(0), b = useSharedValue(0);
  useEffect(() => {
    a.set(withSequence(withTiming(1.14, { duration: 315, easing: SPRING }), withTiming(1, { duration: 385, easing: SPRING })));
    b.set(withDelay(520, withTiming(1, { duration: 1050, easing: Easing.bezier(0.55, 0, 0.75, 0.2) })));
  }, [a, b]);
  const st = useAnimatedStyle(() => {
    const k = b.get();
    return {
      opacity: k < 0.2 ? Math.min(1, a.get()) : 1 - (k - 0.2) / 0.8,
      transform: [{ translateY: k < 0.2 ? 16 * (k / 0.2) : 16 - ((k - 0.2) / 0.8) * (H * 1.1 + 16) }, { scaleX: a.get() * (k < 0.2 ? 1 + 0.05 * (k / 0.2) : 1.05 - 0.7 * ((k - 0.2) / 0.8)) }, { scaleY: a.get() * (k < 0.2 ? 1 - 0.08 * (k / 0.2) : 0.92 - 0.32 * ((k - 0.2) / 0.8)) }],
    };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 35, top: y - 35, zIndex: 10 }, st]}><Pearl hue={3} size={70} still /></Animated.View>;
}
