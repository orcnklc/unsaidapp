import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../state/store';
import type { Unsaid } from '../../domain/types.ts';
import { addVersion, curVersion, keep, sig, textOfBlocks, uid } from '../../domain/rules.ts';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Btn, Chip, IconBtn } from '../../ui/kit';
import { EASE } from '../../ui/motion';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C, F, HUES } from '../../ui/theme';
import { WordMirror, type WordMirrorRef } from '../../ui/WordMirror';

const FS = 28, LH = 35;

/**
 * v3's full-screen writer, for going on with a draft (Devam et) or writing a new version (Düzenle).
 * Editing never touches the original: Bitti saves "Sürüm N".
 */
export default function Write() {
  useNoGalaxy();
  const { id, mode } = useLocalSearchParams<{ id: string; mode: 'draft' | 'edit' | 'future' }>();
  const { get, update, remove, createDraft, now } = useStore();
  const { hud, toast } = useFeedback();
  const fx = useFX();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const future = mode === 'future';
  const [createdId, setCreatedId] = useState<string | null>(null);
  const u0 = get(createdId ?? id);
  const edit = mode === 'edit';
  const startText = u0 ? textOfBlocks(edit ? curVersion(u0).blocks : u0.draft ?? []) : '';
  const [text, setText] = useState(startText);
  const [saved, setSaved] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const uRef = useRef<Unsaid | undefined>(u0);
  const mirror = useRef<WordMirrorRef>(null);
  const empty = !text.trim();
  const blocks = () => [{ id: uid(), type: 'text' as const, text }];
  const changed = sig(blocks()) !== sig([{ id: 'x', type: 'text', text: startText }]);

  const enter = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { enter.set(withTiming(1, { duration: 420, easing: EASE })); }, [enter]);
  const st = useAnimatedStyle(() => ({ opacity: enter.get(), transform: [{ translateX: (1 - enter.get()) * 34 }] }));

  /* drafts save themselves as you write; a new version only on Bitti */
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = (t = text) => {
    if (edit || !t.trim()) return;
    if (!uRef.current) {
      // "Kendine yaz": the draft exists from the first word on, marked for the future
      const d = createDraft([{ id: uid(), type: 'text', text: t }], { future: true, hue: 5 });
      uRef.current = d; setCreatedId(d.id); setSaved(true); return;
    }
    const next = { ...uRef.current, draft: [{ id: uid(), type: 'text' as const, text: t }], updatedAt: now() };
    uRef.current = next; update(next); setSaved(true);
  };
  const onChange = (t: string) => { setText(t); setSaved(false); if (timer.current) clearTimeout(timer.current); if (!edit) timer.current = setTimeout(() => persist(t), 500); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!u0 && !future) return null;
  const hue = HUES[(u0?.hue ?? 5) % HUES.length];

  const back = () => {
    if (timer.current) clearTimeout(timer.current);
    if (edit) { if (changed) { Keyboard.dismiss(); setUnsaved(true); return; } router.back(); return; }
    if (empty) { if (uRef.current) remove(uRef.current.id); if (future) router.back(); else router.dismissTo('/'); return; }
    persist(); router.back(); toast('Taslak kaydedildi.');
  };
  const done = () => {
    if (empty) { toast('Önce bir şey yaz ya da ekle.'); return; }
    if (timer.current) clearTimeout(timer.current);
    if (edit) {
      setUnsaved(false);
      if (!changed) { router.back(); return; }
      const next = addVersion(get(id)!, blocks(), now()); update(next);
      router.back(); hud('layers', `Sürüm ${curVersion(next).seq} kaydedildi`); return;
    }
    persist();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Keyboard.dismiss();
    const target = uRef.current; if (!target) return;
    // v3: a letter to your future self is kept and goes straight to sealing (30 days preselected)
    if (future) { update(keep(target, now())); router.replace({ pathname: '/unsaid/[id]', params: { id: target.id, seal: '30d' } }); return; }
    const go = () => router.replace({ pathname: '/decide/[id]', params: { id: target.id, born: '1' } });
    if (reduce || !mirror.current) { go(); return; }
    mirror.current.measure(words => { fx.condenseStart(words, { fontSize: FS, lineHeight: LH, color: C.ink }); go(); }, H);
  };

  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, st]}>
      <LinearGradient pointerEvents="none" colors={[hue.a + '2E', hue.a + '00']} style={{ position: 'absolute', left: -120, right: -120, top: -300, height: 640, borderRadius: 999 }} />
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri" onPress={back} />
        <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
          <Chip tone="dashed" label={edit && u0 ? `Yeni sürüm · ${curVersion(u0).seq + 1}` : future ? 'Gelecekteki sana' : 'Taslak · yalnızca sen'} />
          <View style={{ height: 16 }} accessibilityLiveRegion="polite">{saved && <Animated.Text entering={FadeIn.duration(300)} style={{ fontSize: 12, color: C.ink3, fontFamily: F.regular }}>Kaydedildi</Animated.Text>}</View>
        </View>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {future && (
            <View style={{ borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, marginTop: 6, marginBottom: 10, backgroundColor: 'rgba(190,175,255,0.07)', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="clock" size={16} color="#D6CCFF" />
              <Animated.Text style={{ fontFamily: F.semibold, fontSize: 18, color: C.ink }}>Gelecekteki sana</Animated.Text>
            </View>
          )}
          {!!u0?.prompt && (
            <View style={{ borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, marginTop: 6, marginBottom: 10, backgroundColor: 'rgba(255,215,160,0.06)' }}>
              <Animated.Text style={{ fontFamily: F.semibold, fontSize: 18, color: C.ink, marginTop: 3 }}>{u0?.prompt}</Animated.Text>
            </View>
          )}
          <View>
            <TextInput autoFocus multiline value={text} onChangeText={onChange} accessibilityLabel="Yazı"
              placeholder={future ? 'Sevgili gelecekteki ben…' : u0?.prompt ? 'Aklına gelen ilk şey…' : 'Aklında ne var?'} placeholderTextColor={C.ink3}
              style={{ minHeight: 48, color: C.ink, fontSize: FS, lineHeight: LH, fontFamily: F.light, paddingHorizontal: 0, paddingVertical: 6, textAlignVertical: 'top', outlineWidth: 0 } as object} />
            <WordMirror ref={mirror} text={text} fontSize={FS} lineHeight={LH} top={6} />
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginHorizontal: 12, padding: 6 }}>
          {([['text', 'Yazı'], ['image', 'Fotoğraf'], ['mic', 'Ses'], ['pen', 'Çizim']] as [IconName, string][]).map(([ic, label]) => (
            <Pressable key={ic} accessibilityRole="button" accessibilityLabel={label} onPress={() => ic === 'text' ? undefined : toast('Fotoğraf, ses ve çizim 6. adımda geliyor.')}
              style={({ pressed }) => ({ minWidth: 64, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 22, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
              <View style={{ width: 41, height: 41, borderRadius: 21, backgroundColor: C.fill1, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={21} /></View>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Bitti" accessibilityState={{ disabled: empty }} disabled={empty} onPress={done}
          style={({ pressed }) => ({ alignSelf: 'center', width: 60, height: 60, borderRadius: 30, marginTop: 4, marginBottom: 14 + insets.bottom, alignItems: 'center', justifyContent: 'center', backgroundColor: empty ? C.fill2 : C.white, transform: [{ scale: pressed ? 0.9 : 1 }], shadowColor: '#fff', shadowOpacity: empty ? 0 : 0.4, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } })}>
          <Icon name="spark" size={22} color={empty ? C.ink3 : C.onWhite} />
        </Pressable>
      </KeyboardAvoidingView>

      {unsaved && (
        <Sheet onClose={() => setUnsaved(false)} label="Kaydedilmemiş değişiklik">
          <SheetHead title="Kaydedilsin mi?" onClose={() => setUnsaved(false)} />
          <View style={{ gap: 10 }}>
            <Btn title="Yeni sürüm olarak kaydet" onPress={done} />
            <Btn title="Değişiklikleri at" kind="secondary" onPress={() => { setUnsaved(false); router.back(); }} />
          </View>
        </Sheet>
      )}
    </Animated.View>
  );
}
