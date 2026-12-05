import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIGHTS, LIGHT_LABEL, THEME_LABEL, isSample, type Thought } from '../../domain/human.ts';
import { Icon } from '../Icon';
import { T, tick } from '../kit';
import { EASE, SPRING } from '../motion';
import { Portal } from '../Portal';
import { C } from '../theme';

type Props = {
  h: Thought;
  enter: 'up' | 'right';
  lit: string | null;
  pickOpen: boolean;
  twinId: string | null;
  glow: number;
  sealedMine: boolean;
  received: string[];
  notes: { id: string; t: string }[];
  canNext: boolean;
  onClose(): void;
  /** a tap beside the card: on another star it opens that one, elsewhere it closes */
  onTapAt?(x: number, y: number): void;
  onNext(): void;
  onLight(k: string): void;
  onTogglePick(): void;
  onUnlight(): void;
  onEcho(): void;
  onOpenTwin(): void;
  onReport(): void;
  onOpenMine(): void;
  onWithdraw(): void;
  onHideNote(id: string): void;
};

/** v3's thought card: the words, "Biri, bir yerlerde.", and one door for answering: a light, and from there "Bende de". */
export function ThoughtCard(p: Props) {
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const enter = useSharedValue(reduce ? 1 : 0), dx = useSharedValue(0), dy = useSharedValue(0), out = useSharedValue(0);
  useEffect(() => { enter.set(withTiming(1, { duration: p.enter === 'right' ? 450 : 500, easing: SPRING })); }, [enter, p.enter, p.h.id]);

  const leaveNext = () => { tick(); p.onNext(); };
  const pan = usePanGesture({
    minDistance: 8,
    onUpdate: e => { 'worklet'; if (Math.abs(e.translationX) > Math.abs(e.translationY)) { dx.set(Math.min(30, e.translationX)); dy.set(0); } else { dy.set(Math.max(-10, e.translationY)); dx.set(0); } },
    onDeactivate: e => {
      'worklet';
      if (p.canNext && e.translationX < -70 && Math.abs(e.translationX) > Math.abs(e.translationY)) { out.set(withTiming(1, { duration: 220 })); runOnJS(leaveNext)(); return; }
      if (e.translationY > 90) { dy.set(withTiming(900, { duration: 250 })); runOnJS(p.onClose)(); return; }
      dx.set(withTiming(0, { duration: 400, easing: SPRING })); dy.set(withTiming(0, { duration: 400, easing: SPRING }));
    },
  });
  const card = useAnimatedStyle(() => {
    const k = enter.get(), o = out.get();
    const inX = p.enter === 'right' ? (1 - k) * 260 : 0, inY = p.enter === 'up' ? (1 - k) * 160 : 0, rot = p.enter === 'right' ? (1 - k) * 4 : 0;
    return {
      opacity: Math.min(1, k * 1.3) * (1 - o),
      transform: [{ translateX: inX + dx.get() - o * 420 }, { translateY: inY + dy.get() }, { rotate: `${rot + dx.get() / 40 - o * 6}deg` }],
    };
  });

  const h = p.h;
  return (
    <Portal>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Pressable accessibilityLabel="Kapat" onPress={e => (p.onTapAt ? p.onTapAt(e.nativeEvent.pageX, e.nativeEvent.pageY) : p.onClose())} style={StyleSheet.absoluteFill}>
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
        </Pressable>
        <GestureDetector gesture={pan}>
          <Animated.View accessibilityViewIsModal accessibilityLabel="Unsaid"
            style={[{ position: 'absolute', left: 10, right: 10, bottom: 10 + insets.bottom, maxHeight: '74%', paddingTop: 8, paddingBottom: 18, paddingHorizontal: 16, gap: 12, borderRadius: 18, backgroundColor: '#0C0C13', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 25, shadowOffset: { width: 0, height: -10 } }, card]}>
            <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(238,236,246,0.22)', marginTop: 2, marginBottom: -2 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 }}>
              <T style={{ fontSize: 11, letterSpacing: 1.54, color: C.ink3, fontWeight: '600' }}>{h.mine ? 'SENİN' : (THEME_LABEL[h.th ?? ''] ?? '').toLocaleUpperCase('tr-TR') + (isSample(h) ? ' · ÖRNEK' : '')}</T>
              <View style={{ flex: 1 }} />
              {!h.mine && <Ib icon="more" label="Bildir ya da gizle" onPress={p.onReport} />}
              <Ib icon="close" label="Kapat" onPress={p.onClose} />
            </View>
            <View style={{ paddingHorizontal: 2 }}>
              {p.sealedMine
                ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="lock" size={22} /><T style={{ fontSize: 27, fontWeight: '300' }}>Mühürlü</T></View>
                : <T style={{ fontSize: 27, lineHeight: 33, fontWeight: '300', textShadowColor: 'rgba(255,224,170,0.55)', textShadowRadius: p.glow ? 30 * [0, 0.35, 0.55, 0.8][p.glow] : 0 }}>{h.t}</T>}
              {!h.mine && <T style={{ marginTop: 10, fontSize: 14, color: C.ink3 }}>{isSample(h) ? 'Bir örnek. Gerçek yazılar geldikçe azalır.' : 'Biri, bir yerlerde.'}</T>}
              {h.mine && p.received.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {p.received.map(k => <LightChip key={k} label={LIGHT_LABEL[k]} />)}
                </View>
              )}
              {h.mine && p.notes.map(n => <NoteRow key={n.id} t={n.t} onHide={() => p.onHideNote(n.id)} />)}
            </View>
            {h.mine ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pill icon="orbs" label="Aç" onPress={p.onOpenMine} />
                <Pill label="Geri çek" onPress={p.onWithdraw} />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {/* the words: a clean left-aligned set; picking one closes it */}
                {p.pickOpen && (
                  <Animated.View entering={reduce ? undefined : FadeIn.duration(250)} style={{ gap: 10 }}>
                    <T style={{ fontSize: 11, letterSpacing: 1.54, color: C.ink3, fontWeight: '600' }}>BİR SÖZ BIRAK</T>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Bir söz seç" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {LIGHTS.map(([k, l]) => {
                        const on = p.lit === k;
                        return (
                          <Pressable key={k} accessibilityRole="radio" aria-checked={on} accessibilityState={{ checked: on }} onPress={() => { tick(); p.onLight(k); }}
                            style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center', backgroundColor: on ? '#FFE2B3' : C.fill1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                            <T style={{ fontSize: 15, fontWeight: '500', color: on ? '#2A1D05' : C.ink }}>{l}</T>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Animated.View>
                )}
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  {p.pickOpen ? (
                    <>
                      <Pressable accessibilityRole="button" accessibilityLabel="Tamam" onPress={() => { tick(); p.onTogglePick(); }}
                        style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: 'rgba(255,214,150,0.14)', borderWidth: 1, borderColor: 'rgba(255,220,160,0.45)', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                        <Icon name="check" size={16} color="#FFE2B3" />
                        <T style={{ fontSize: 15, fontWeight: '600', color: '#FFE2B3' }}>Tamam</T>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel="Geri al" onPress={() => { tick(); p.onUnlight(); }}
                        style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', backgroundColor: C.fill1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                        <T style={{ fontSize: 15, fontWeight: '500', color: C.ink2 }}>Geri al</T>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={p.lit ? `Işığın: ${LIGHT_LABEL[p.lit]}. Değiştir` : 'Anlıyorum'} accessibilityState={{ selected: !!p.lit, expanded: false }}
                      onPress={() => { tick(); if (p.lit) p.onTogglePick(); else p.onLight('anliyorum'); }}
                      style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: p.lit ? 'rgba(255,214,150,0.14)' : C.fill1, borderWidth: 1, borderColor: p.lit ? 'rgba(255,220,160,0.45)' : 'transparent', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                      <Icon name="sun" size={16} color={p.lit ? '#FFE2B3' : C.ink} />
                      <T numberOfLines={1} style={{ flexShrink: 1, fontSize: 15, fontWeight: '600', color: p.lit ? '#FFE2B3' : C.ink }}>{p.lit ? LIGHT_LABEL[p.lit] : 'Anlıyorum'}</T>
                      {!!p.lit && <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chev" size={12} color="#FFE2B3" /></View>}
                    </Pressable>
                  )}
                  {p.canNext && (
                    <Pressable accessibilityRole="button" accessibilityLabel="Sonraki" onPress={() => { out.set(withTiming(1, { duration: 220, easing: EASE })); leaveNext(); }}
                      style={({ pressed }) => ({ height: 48, paddingLeft: 16, paddingRight: 14, borderRadius: 24, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                      <T style={{ fontSize: 15, fontWeight: '600', color: '#0b0b12' }}>Sonraki</T>
                      <Icon name="arrow" size={18} color="#0b0b12" />
                    </Pressable>
                  )}
                </View>
                {/* "Bende de" steps out once you have felt it, on its own full row, always lit up */}
                {(p.twinId || p.lit) && (
                  <Animated.View entering={reduce ? undefined : FadeIn.duration(300)}>
                    <Pressable accessibilityRole="button" accessibilityLabel={p.twinId ? 'Seninki' : 'Bende de: kendi sözünle yaz'} onPress={() => { tick(); if (p.twinId) p.onOpenTwin(); else p.onEcho(); }}
                      style={({ pressed }) => ({ minHeight: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, backgroundColor: 'rgba(190,180,255,0.14)', borderWidth: 1, borderColor: 'rgba(200,190,255,0.45)', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                      <Icon name="twin" size={16} color="#fff" />
                      <T style={{ fontSize: 15, fontWeight: '600', color: '#fff' }}>{p.twinId ? 'Seninki' : 'Bende de'}</T>
                      <T numberOfLines={1} style={{ flex: 1, fontSize: 14, color: 'rgba(238,236,246,0.65)' }}>{p.twinId ? 'Senin yazdığın' : 'Senin de var mı?'}</T>
                      <Icon name="chev" size={13} color="rgba(238,236,246,0.65)" />
                    </Pressable>
                  </Animated.View>
                )}
              </View>
            )}
          </Animated.View>
        </GestureDetector>
      </View>
    </Portal>
  );
}

function Ib({ icon, label, onPress }: { icon: 'more' | 'close'; label: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }} hitSlop={4}
      style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={16} color={C.ink2} />
    </Pressable>
  );
}
function Pill({ icon, label, on, onPress }: { icon?: 'twin' | 'orbs'; label: string; on?: boolean; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => { tick(); onPress(); }}
      style={({ pressed }) => ({ flex: 1, minHeight: 36, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: on ? 'rgba(190,180,255,0.14)' : C.fill1, borderWidth: on ? 1 : 0, borderColor: 'rgba(200,190,255,0.4)', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {icon && <Icon name={icon} size={14} color={on ? '#fff' : C.ink2} />}
      <T style={{ fontSize: 13, fontWeight: '500', color: on ? '#fff' : C.ink2 }}>{label}</T>
    </Pressable>
  );
}
export function LightChip({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24, paddingHorizontal: 9, borderRadius: 7, backgroundColor: C.fill1 }}>
      <Icon name="sun" size={12} color={C.ink2} /><T style={{ fontSize: 11.5, fontWeight: '600', color: C.ink2 }}>{label}</T>
    </View>
  );
}
export function NoteRow({ t, onHide }: { t: string; onHide(): void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 10, paddingVertical: 10, paddingLeft: 12, paddingRight: 36, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' }}>
      <View style={{ width: 5, height: 5, marginTop: 8, marginHorizontal: 3, borderRadius: 3, backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 0.8, shadowRadius: 6 }} />
      <T style={{ flex: 1, fontSize: 15.5, lineHeight: 21.7, fontWeight: '500' }}>{t}</T>
      <Pressable accessibilityRole="button" accessibilityLabel="Bunu gizle" onPress={() => { tick(); onHide(); }} style={{ position: 'absolute', right: 4, top: 4, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" size={14} color={C.ink3} />
      </Pressable>
    </View>
  );
}
