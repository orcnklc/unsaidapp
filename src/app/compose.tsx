import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions, type LayoutRectangle } from 'react-native';
import Animated, { Easing, FadeIn, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SPRING } from '../ui/motion';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../state/store';
import { ui } from '../state/ui';
import type { Unsaid } from '../domain/types.ts';
import { todayPrompt, uid } from '../domain/rules.ts';
import { useFeedback } from '../ui/feedback';
import { useFX, type Word } from '../ui/fx';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/iconPaths';
import { T } from '../ui/kit';
import { C, F } from '../ui/theme';

const FS = 21, LH = 29;

/**
 * v3's writing sheet. Your universe stays behind it, blurred. Only × and Bitti above the text;
 * the hint is the day's question. It saves itself as you write; where it goes is decided after Bitti.
 */
export default function Compose() {
  const { id: draftId, prompt } = useLocalSearchParams<{ id?: string; prompt?: string }>();
  const { get, createDraft, update, remove, now } = useStore();
  const { toast } = useFeedback();
  const fx = useFX();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const reduce = useReducedMotion();

  const existing = draftId ? get(draftId) : undefined;
  const [text, setText] = useState(() => (existing?.draft ?? []).filter(b => b.type === 'text').map(b => b.text ?? '').join('\n'));
  const [saved, setSaved] = useState(false);
  const uRef = useRef<Unsaid | undefined>(existing);
  const isNew = !existing;
  const empty = !text.trim();
  const hint = prompt || todayPrompt(now());

  /* ---------- saving as you write ---------- */
  const persist = (t = text): Unsaid | undefined => {
    if (!t.trim()) return uRef.current;
    const blocks = [{ id: uid(), type: 'text' as const, text: t }];
    if (!uRef.current) uRef.current = createDraft(blocks, { prompt: prompt || null });
    else { const next = { ...uRef.current, draft: blocks, updatedAt: now() }; uRef.current = next; update(next); }
    setSaved(true);
    return uRef.current;
  };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChange = (t: string) => { setText(t); setSaved(false); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => persist(t), 500); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  /* ---------- the sheet's own motion ---------- */
  const y = useSharedValue(reduce ? 0 : H), scrim = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    y.set(withTiming(0, { duration: 420, easing: Easing.bezier(0.2, 0.9, 0.25, 1) }));
    scrim.set(withTiming(1, { duration: 300 }));
  }, [y, scrim]);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const back = useAnimatedStyle(() => ({ opacity: scrim.get() }));

  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    Keyboard.dismiss();
    if (empty) { if (uRef.current && isNew) remove(uRef.current.id); router.back(); return; }
    const u = persist();
    if (isNew && u) ui.set({ settleId: u.id });
    router.back();
    toast('Taslak kaydedildi.');
  };
  const drag = usePanGesture({
    onUpdate: e => { 'worklet'; y.set(Math.max(0, e.translationY)); },
    onDeactivate: e => {
      'worklet';
      if (e.translationY > 110) { y.set(withTiming(H, { duration: 220 })); scrim.set(withTiming(0, { duration: 220 })); runOnJS(close)(); }
      else y.set(withTiming(0, { duration: 300, easing: SPRING }));
    },
  });

  /* ---------- Bitti: the words gather into one star ---------- */
  const mirror = useRef<ComponentRef<typeof View>>(null);
  const layouts = useRef<Record<number, LayoutRectangle>>({});
  const pieces = text.split(/(\n)/).flatMap(p => (p === '\n' ? ['\n'] : p.split(/(\s+)/).filter(w => w && !/^\s+$/.test(w))));
  const done = () => {
    if (empty) return;
    if (timer.current) clearTimeout(timer.current);
    const u = persist(); if (!u) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Keyboard.dismiss();
    const go = () => router.replace({ pathname: '/decide/[id]', params: { id: u.id, born: '1' } });
    if (reduce || !mirror.current) { go(); return; }
    mirror.current.measureInWindow((mx, my) => {
      const words: Word[] = [];
      pieces.forEach((w, i) => { const l = layouts.current[i]; if (w !== '\n' && l && my + l.y + l.height > 0 && my + l.y < H) words.push({ text: w, x: mx + l.x, y: my + l.y, w: l.width, h: l.height }); });
      fx.condenseStart(words, { fontSize: FS, lineHeight: LH, color: C.ink });
      go();
    });
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <BlurView intensity={14} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.32)' }]} />
        <Pressable accessibilityLabel="Taslak olarak kapat" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.2)' }]} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View accessibilityViewIsModal accessibilityLabel="Yeni bir Unsaid"
          style={[{ maxHeight: H - 70 - insets.top, backgroundColor: 'rgba(17,16,26,0.97)', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingTop: 4, paddingHorizontal: 16, paddingBottom: 10 + insets.bottom, shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 30, shadowOffset: { width: 0, height: -24 } }, sheet]}>
          <GestureDetector gesture={drag}>
            <View>
              <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 6, marginBottom: 2 }} />
              <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={empty ? 'Kapat' : 'Taslak olarak kapat'} onPress={close}
                  style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}>
                  <Icon name="close" size={18} color={C.ink2} />
                </Pressable>
                <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite">
                  {saved && <Animated.Text entering={FadeIn.duration(300)} style={{ fontSize: 12, color: C.ink3, fontFamily: F.regular }}>Kaydedildi</Animated.Text>}
                </View>
                <Pressable accessibilityRole="button" accessibilityState={{ disabled: empty }} disabled={empty} onPress={done}
                  style={({ pressed }) => ({ minWidth: 72, height: 38, paddingHorizontal: 18, borderRadius: 999, backgroundColor: '#fff', opacity: empty ? 0.28 : 1, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <T style={{ color: '#0b0b12', fontWeight: '600', fontSize: 15 }}>Bitti</T>
                </Pressable>
              </View>
            </View>
          </GestureDetector>

          <View style={{ flexShrink: 1, minHeight: 170, paddingTop: 8, paddingHorizontal: 2, paddingBottom: 12 }}>
            <View>
              <TextInput autoFocus multiline value={text} onChangeText={onChange} placeholder={hint} placeholderTextColor="rgba(255,255,255,0.32)" accessibilityLabel="Yazı"
                style={{ minHeight: 130, color: C.ink, fontSize: FS, lineHeight: LH, fontFamily: F.light, textAlignVertical: 'top', paddingHorizontal: 0, paddingVertical: 6, outlineWidth: 0 } as object} />
              {/* an invisible copy of the text, word by word, so we know where every word sits */}
              <View ref={mirror} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 6, flexDirection: 'row', flexWrap: 'wrap', opacity: 0 }}>
                {pieces.map((w, i) => w === '\n'
                  ? <View key={i} style={{ width: '100%', height: 0 }} />
                  : <T key={i} onLayout={e => { layouts.current[i] = e.nativeEvent.layout; }} style={{ fontSize: FS, lineHeight: LH, fontWeight: '300' }}>{w + ' '}</T>)}
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)' }}>
            {([['image', 'Fotoğraf ekle'], ['mic', 'Ses ekle'], ['pen', 'Çizim ekle']] as [IconName, string][]).map(([ic, label]) => (
              <Pressable key={ic} accessibilityRole="button" accessibilityLabel={label} onPress={() => toast('Fotoğraf, ses ve çizim 6. adımda geliyor.')}
                style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.08)' : 'transparent' })}>
                <View style={{ width: 41, height: 41, borderRadius: 21, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={21} /></View>
              </Pressable>
            ))}
            <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(180,230,200,0.8)' }} />
              <T style={{ fontSize: 12, color: C.ink3 }}>Yalnızca sen</T>
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
