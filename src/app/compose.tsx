import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../state/store';
import { track } from '../net/usage';
import { ui } from '../state/ui';
import type { Block, Unsaid } from '../domain/types.ts';
import { blocksEmpty, nonEmpty, textOfBlocks, todayPrompt, uid } from '../domain/rules.ts';
import { SKY_THEMES, THEME_LABEL, guessTheme } from '../domain/human.ts';
import { useFeedback } from '../ui/feedback';
import { useFX } from '../ui/fx';
import { Icon } from '../ui/Icon';
import { T } from '../ui/kit';
import { SPRING } from '../ui/motion';
import { feel } from '../ui/feel';
import { BlockEditor, ensureTrailingText, withAdded, type EditorRef } from '../ui/media/BlockEditor';
import { DrawScreen } from '../ui/media/DrawScreen';
import { pickPhoto } from '../ui/media/pickPhoto';
import { VoiceSheet } from '../ui/media/VoiceSheet';
import { C, F } from '../ui/theme';

const FS = 21, LH = 29;

/**
 * v3's writing sheet. Your universe stays behind it, blurred. Only × and Bitti above the text;
 * the hint is the day's question. Photo, voice and drawing below. It saves itself as you write;
 * where it goes is decided after Bitti.
 */
export default function Compose() {
  const { id: draftId, prompt, sky: skyP, th: thP } = useLocalSearchParams<{ id?: string; prompt?: string; sky?: string; th?: string }>();
  // written from the sky: only words go there, so only words are offered, and the sky switch starts on
  const fromSky = skyP === '1' && !draftId;
  const { get, createDraft, update, remove, now } = useStore();
  useEffect(() => { track('compose_open'); }, []);
  const { toast } = useFeedback();
  const fx = useFX();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const reduce = useReducedMotion();

  const existing = draftId ? get(draftId) : undefined;
  const [blocks, setBlocks] = useState<Block[]>(() => ensureTrailingText((existing?.draft ?? []).map(b => ({ ...b }))));
  const [saved, setSaved] = useState(false);
  const [voice, setVoice] = useState<null | { auto: boolean }>(null);
  const [draw, setDraw] = useState<null | { bid: string | null }>(null);
  const uRef = useRef<Unsaid | undefined>(existing);
  const editor = useRef<EditorRef>(null);
  const isNew = !existing;
  const empty = blocksEmpty(blocks);
  // which cluster it lands in: the one you wrote from, else a guess from the words until you pick one
  const [picked, setPicked] = useState<string | null>(() => ((SKY_THEMES as readonly string[]).includes(thP ?? '') ? thP! : null));
  const corner = picked ?? guessTheme(textOfBlocks(blocks));
  const hint = fromSky ? 'Gökyüzüne ne bırakmak istersin?' : prompt || todayPrompt(now());

  /* ---------- saving as you write ---------- */
  const persist = (bl = blocks): Unsaid | undefined => {
    if (blocksEmpty(bl)) return uRef.current;
    const clean = bl.filter(nonEmpty);
    if (!uRef.current) uRef.current = createDraft(clean, { prompt: prompt || null });
    else { const next = { ...uRef.current, draft: clean, updatedAt: now() }; uRef.current = next; update(next); }
    setSaved(true);
    return uRef.current;
  };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const change = (bl: Block[], soon = false) => {
    setBlocks(bl); setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    if (soon) persist(bl); else timer.current = setTimeout(() => persist(bl), 500);
  };
  const add = (b: Block) => change(withAdded(blocks, b), true);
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
  const done = () => {
    if (empty) { toast('Önce bir şey yaz ya da ekle.'); return; }
    if (timer.current) clearTimeout(timer.current);
    const u = persist(); if (!u) return;
    feel('whoosh');
    Keyboard.dismiss();
    if (fromSky) ui.set({ dec: { id: u.id, pub: true, theme: corner } });
    const go = () => router.replace({ pathname: '/decide/[id]', params: { id: u.id, born: '1' } });
    if (reduce || !editor.current) { go(); return; }
    editor.current.measure(words => { fx.condenseStart(words, { fontSize: FS, lineHeight: LH, color: C.ink }); go(); }, H);
  };

  /* ---------- the three tools ---------- */
  const photo = async () => {
    Keyboard.dismiss();
    try { const b = await pickPhoto(); if (b) add(b); } catch (e) { toast(e instanceof Error && e.message === 'camera-denied' ? 'Kamera izni yok. Ayarlar’dan Unsaid’e kamera izni verebilirsin.' : 'Bu fotoğraf açılamadı. Başka bir tane dene.'); }
  };
  const micHold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const micHeld = useRef(false);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <BlurView intensity={14} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.32)' }]} />
        <Pressable accessibilityLabel="Taslak olarak kapat" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.2)' }]} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View accessibilityViewIsModal accessibilityLabel="Yeni bir Unsaid"
          style={[{ maxHeight: H - 70 - insets.top, flexShrink: 1, backgroundColor: 'rgba(17,16,26,0.97)', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingTop: 4, paddingHorizontal: 16, paddingBottom: 10 + insets.bottom, shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 30, shadowOffset: { width: 0, height: -24 } }, sheet]}>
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

          <ScrollView style={{ flexShrink: 1, minHeight: 170 }} contentContainerStyle={{ paddingTop: 8, paddingHorizontal: 2, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
            <BlockEditor ref={editor} blocks={blocks} onChange={bl => change(bl)} fontSize={FS} lineHeight={LH} placeholder={hint} placeholderColor="rgba(255,255,255,0.32)" autoFocus
              onEditDrawing={bid => { Keyboard.dismiss(); setDraw({ bid }); }} />
          </ScrollView>

          {fromSky && (
            <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)', gap: 6 }}>
              <T style={{ fontSize: 12, color: C.ink3, paddingHorizontal: 2 }}>Hangi kümeye düşsün?</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={{ gap: 6, paddingBottom: 2 }} accessibilityLabel="Küme">
                {SKY_THEMES.map(k => {
                  const on = corner === k;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { void Haptics.selectionAsync().catch(() => {}); setPicked(k); }}
                      style={{ minHeight: 32, paddingHorizontal: 13, borderRadius: 9, justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: on ? 'rgba(255,255,255,0.3)' : 'transparent' }}>
                      <T style={{ fontSize: 13, fontWeight: on ? '600' : '500', color: on ? '#fff' : C.ink2 }}>{THEME_LABEL[k]}</T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 8, borderTopWidth: fromSky ? 0 : 1, borderTopColor: 'rgba(255,255,255,0.07)' }}>
            {fromSky ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 4 }}>
                <Icon name="globe" size={14} color={C.ink3} />
                <T style={{ fontSize: 12.5, color: C.ink3 }}>Gökyüzüne yalnızca yazı gider</T>
              </View>
            ) : <>
            <Tool icon="image" label="Fotoğraf ekle" onPress={() => void photo()} />
            <Tool icon="mic" label="Ses ekle. Basılı tutarsan hemen kaydeder."
              onPressIn={() => { micHeld.current = false; micHold.current = setTimeout(() => { micHeld.current = true; void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); Keyboard.dismiss(); setVoice({ auto: true }); }, 450); }}
              onPressOut={() => { if (micHold.current) clearTimeout(micHold.current); }}
              onPress={() => { if (micHeld.current) { micHeld.current = false; return; } Keyboard.dismiss(); setVoice({ auto: false }); }} />
            <Tool icon="pen" label="Çizim ekle" onPress={() => { Keyboard.dismiss(); setDraw({ bid: null }); }} />
            <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(180,230,200,0.8)' }} />
              <T style={{ fontSize: 12, color: C.ink3 }}>Yalnızca sen</T>
            </View>
            </>}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>

      {voice && <VoiceSheet autoStart={voice.auto} onClose={() => setVoice(null)} onAdd={b => { setVoice(null); add(b); }} />}
      {draw && (
        <DrawScreen initial={draw.bid ? blocks.find(b => b.id === draw.bid)?.strokes : undefined} onCancel={() => setDraw(null)}
          onDone={(strokes, aspect) => {
            const bid = draw.bid; setDraw(null);
            if (!strokes.length) return;
            if (bid) change(blocks.map(b => (b.id === bid ? { ...b, strokes, aspect } : b)), true);
            else add({ id: uid(), type: 'drawing', strokes, aspect });
          }} />
      )}
    </View>
  );
}

function Tool({ icon, label, onPress, onPressIn, onPressOut }: { icon: 'image' | 'mic' | 'pen'; label: string; onPress(): void; onPressIn?(): void; onPressOut?(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.08)' : 'transparent' })}>
      <View style={{ width: 41, height: 41, borderRadius: 21, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} /></View>
    </Pressable>
  );
}
