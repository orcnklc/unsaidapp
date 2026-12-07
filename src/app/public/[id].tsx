import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import { ui } from '../../state/ui';
import { curVersion, isSealed, publish, redact, textOfBlocks } from '../../domain/rules.ts';
import { SKY_THEMES, THEME_LABEL, guessTheme, oneLine } from '../../domain/human.ts';
import { LIVE } from '../../config';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { feel } from '../../ui/feel';
import { Btn, Chip, IconBtn, T, tick } from '../../ui/kit';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { EASE, SPRING } from '../../ui/motion';
import { Pearl } from '../../ui/Pearl';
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
  const [phase, setPhase] = useState<'idle' | 'gather' | 'launch'>('idle');
  // from inside a cluster of the sky, that cluster comes chosen
  const [theme, setTheme] = useState<string | null>(() => { const h = ui.get().skyHere; return h && (SKY_THEMES as readonly string[]).includes(h) ? h : null; });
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
  const hid = redact(txt) !== txt;
  const other = (curVersion(u)?.blocks ?? []).some(b => b.type !== 'text');
  const corner = theme ?? guessTheme(red);

  const send = () => {
    feel('light');
    // then straight to the sky, where its star lands
    const done = () => {
      const p = publish(u, txt, now()); update({ ...p, public: p.public && { ...p.public, theme: corner } });
      ui.set({ skyTo: u.id, letGo: u.id }); router.dismissTo('/'); setTimeout(() => router.navigate('/gokyuzu'), 30);
      hud('globe', 'Gökyüzüne bırakıldı');
    };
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
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center icon="globe" label={LIVE ? 'Gökyüzü' : 'Gökyüzü · DEMO'} /></View>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 22 }}>
        <View style={{ gap: 6 }}>
          <T accessibilityRole="header" style={{ fontSize: 30, fontWeight: '500', letterSpacing: -0.6 }}>Gökyüzüne bırak</T>
          <T style={{ fontSize: 15, lineHeight: 21, color: C.ink2 }}>Yazdığın gider, kimin yazdığı gitmez.</T>
        </View>
        {txt ? (
          <>
            <View style={{ gap: 10 }}>
              <T style={{ fontSize: 11, letterSpacing: 1.54, color: C.ink3, fontWeight: '600' }}>BÖYLE GÖRÜNECEK</T>
              {/* the same card people will open in the sky */}
              <View ref={bubble} style={{ padding: 20, borderRadius: 18, backgroundColor: '#0C0C13', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
                <Animated.View style={quoteSt}>
                  <View>
                    <T style={{ fontSize: 24, lineHeight: 30, fontWeight: '300' }}>{red}</T>
                    <WordMirror ref={mirror} text={red} fontSize={24} lineHeight={30} />
                  </View>
                  <T style={{ fontSize: 14, color: C.ink3, marginTop: 12 }}>Biri, bir yerlerde.</T>
                </Animated.View>
              </View>
              {hid && <Chip tone="slate" icon="shield" label="Kişisel bilgiler gizlendi" />}
            </View>
            <View style={{ gap: 10 }}>
              <T style={{ fontSize: 11, letterSpacing: 1.54, color: C.ink3, fontWeight: '600' }}>HANGİ KÖŞEYE?</T>
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {SKY_THEMES.map(k => {
                  const on = corner === k;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tick(); setTheme(k); }}
                      style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? 'rgba(255,226,179,0.14)' : C.fill1, borderWidth: 1, borderColor: on ? '#FFE2B3' : 'transparent', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                      <T style={{ fontSize: 15, fontWeight: on ? '600' : '500', color: on ? '#FFE2B3' : C.ink2 }}>{THEME_LABEL[k]}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={{ backgroundColor: C.fill1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 4 }}>
              <Info icon="user" text="Profil yok. Adın hiçbir yerde görünmez." />
              <Info icon="shield" text="İsim, telefon ve linkler kendiliğinden gizlenir." />
              {other && <Info icon="image" text="Ses, fotoğraf ve çizim sende kalır; yalnızca yazı gider." />}
              <Info icon="eye" text="Hemen gökyüzünde belirir, seni oraya götürürüz." />
              <Info icon="undo" text="İstediğin zaman geri çekebilirsin." last />
            </View>
          </>
        ) : <T style={{ color: C.ink2 }}>Yalnızca yazı bırakılabilir.</T>}
      </ScrollView>
      {!!txt && (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14 + insets.bottom, gap: 10 }}>
          {/* a note, not a box to tick every time */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 4 }}>
            <Icon name="info" size={16} color={C.ink3} />
            <T style={{ flex: 1, fontSize: 13.5, lineHeight: 19, color: C.ink2 }}>Herkes okuyabilir. Kimseyi incitmeyen, kimsenin bilgisini içermeyen bir şey bırak.</T>
          </View>
          <Btn title="Gökyüzüne gönder" icon="up" disabled={phase !== 'idle'} onPress={send} />
        </View>
      )}
      {phase === 'launch' && center && <Rise x={center.x} y={center.y - insets.top} H={H} />}
    </Animated.View>
  );
}

function Info({ icon, text, last }: { icon: IconName; text: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <Icon name={icon} size={16} color={C.ink2} />
      <T style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>{text}</T>
    </View>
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
