import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../state/store';
import type { Block, Unsaid } from '../../domain/types.ts';
import { NOTE_MAX, addVersion, blocksEmpty, curVersion, keep, nonEmpty, sig, textOfBlocks, uid } from '../../domain/rules.ts';
import { findThought } from '../../domain/human.ts';
import { useFeedback } from '../../ui/feedback';
import { useFX } from '../../ui/fx';
import { Icon } from '../../ui/Icon';
import type { IconName } from '../../ui/iconPaths';
import { Btn, Chip, IconBtn, T, tick } from '../../ui/kit';
import { EASE } from '../../ui/motion';
import { feel } from '../../ui/feel';
import { BlockEditor, ensureTrailingText, withAdded, type EditorRef } from '../../ui/media/BlockEditor';
import { DrawScreen } from '../../ui/media/DrawScreen';
import { pickPhoto } from '../../ui/media/pickPhoto';
import { VoiceSheet } from '../../ui/media/VoiceSheet';
import { Sheet, SheetHead, Switch } from '../../ui/Sheet';
import { useNoGalaxy } from '../../ui/sky/SkyContext';
import { C, F, HUES } from '../../ui/theme';

const FS = 28, LH = 35;

/**
 * v3's full-screen writer, for going on with a draft (Devam et), writing a new version (Düzenle)
 * or a letter to your future self (Kendine yaz). Editing never touches the original: Bitti saves "Sürüm N".
 */
export default function Write() {
  useNoGalaxy();
  const { id, mode, h: echoParam } = useLocalSearchParams<{ id: string; mode: 'draft' | 'edit' | 'future' | 'echo' | 'to'; h?: string }>();
  const { get, update, remove, createDraft, now, app, items } = useStore();
  const { hud, toast } = useFeedback();
  const fx = useFX();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const future = mode === 'future', edit = mode === 'edit';
  // "Bende de": your own words next to someone else's; a short, unsigned part may be shown to them
  const echo = mode === 'echo' || !!get(id)?.echoOf;
  const echoOf = echoParam ?? get(id)?.echoOf ?? null;
  const thought = echoOf ? findThought(echoOf, app, items) : undefined;
  const [showTo, setShowTo] = useState(!!get(id)?.showTo);
  // "Birine yaz": a letter to someone, with a "Kime" line on top
  const letter = mode === 'to' || typeof get(id)?.to === 'string';
  const [to, setTo] = useState(get(id)?.to ?? '');
  const [createdId, setCreatedId] = useState<string | null>(null);
  const u0 = get(createdId ?? id);
  const [start] = useState<Block[]>(() => (u0 ? (edit ? curVersion(u0).blocks.map(b => ({ ...b, id: uid() })) : (u0.draft ?? []).map(b => ({ ...b }))) : []));
  const [blocks, setBlocks] = useState<Block[]>(() => ensureTrailingText(start));
  const [saved, setSaved] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [voice, setVoice] = useState(false);
  const [draw, setDraw] = useState<null | { bid: string | null }>(null);
  const uRef = useRef<Unsaid | undefined>(u0);
  const editor = useRef<EditorRef>(null);
  const empty = blocksEmpty(blocks);
  const changed = sig(blocks) !== sig(start);
  const noteLen = textOfBlocks(blocks.filter(nonEmpty)).trim().length;

  const enter = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { enter.set(withTiming(1, { duration: 420, easing: EASE })); }, [enter]);
  const st = useAnimatedStyle(() => ({ opacity: enter.get(), transform: [{ translateX: (1 - enter.get()) * 34 }] }));

  /* drafts save themselves as you write; a new version only on Bitti */
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = (bl = blocks) => {
    if (edit || blocksEmpty(bl)) return;
    const clean = bl.filter(nonEmpty);
    if (!uRef.current) {
      // "Kendine yaz": the draft exists from the first word on, marked for the future
      const d = createDraft(clean, echo ? { echoOf, showTo, hue: 3 } : letter ? { to } : { future: true, hue: 5 });
      uRef.current = d; setCreatedId(d.id); setSaved(true); return;
    }
    const next = { ...uRef.current, draft: clean, showTo: echo ? showTo : uRef.current.showTo, ...(letter ? { to } : {}), updatedAt: now() };
    uRef.current = next; update(next); setSaved(true);
  };
  const change = (bl: Block[], soon = false) => {
    setBlocks(bl); setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    if (edit) return;
    if (soon) persist(bl); else timer.current = setTimeout(() => persist(bl), 500);
  };
  const add = (b: Block) => change(withAdded(blocks, b), true);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!u0 && !future && !echo && !letter) return null;
  const hue = HUES[(u0?.hue ?? 5) % HUES.length];

  const back = () => {
    if (timer.current) clearTimeout(timer.current);
    if (edit) { if (changed) { Keyboard.dismiss(); setUnsaved(true); return; } router.back(); return; }
    if (empty) { if (uRef.current) remove(uRef.current.id); if (future || echo || letter) router.back(); else router.dismissTo('/'); return; }
    persist(); router.back(); toast('Taslak kaydedildi.');
  };
  const done = () => {
    if (empty) { toast('Önce bir şey yaz ya da ekle.'); return; }
    if (echo && showTo) {
      const L = noteLen; if (!L) { toast('Ona yalnızca yazı gidebilir.'); return; }
      if (L > NOTE_MAX) { feel('error'); toast(`Ona gidecek yazı en fazla ${NOTE_MAX} karakter.`); return; }
    }
    if (timer.current) clearTimeout(timer.current);
    if (edit) {
      setUnsaved(false);
      if (!changed) { router.back(); return; }
      const next = addVersion(get(id)!, blocks, now()); update(next);
      router.back(); hud('layers', `Sürüm ${curVersion(next).seq} kaydedildi`); return;
    }
    persist();
    feel('whoosh');
    Keyboard.dismiss();
    const target = uRef.current; if (!target) return;
    // v3: a letter to your future self is kept and goes straight to sealing (30 days preselected)
    if (future) { update(keep(target, now())); router.replace({ pathname: '/unsaid/[id]', params: { id: target.id, seal: '30d' } }); return; }
    const go = () => router.replace({ pathname: '/decide/[id]', params: { id: target.id, born: '1' } });
    if (reduce || !editor.current) { go(); return; }
    editor.current.measure(words => { fx.condenseStart(words, { fontSize: FS, lineHeight: LH, color: C.ink }); go(); }, H);
  };
  const photo = async () => { Keyboard.dismiss(); try { const b = await pickPhoto(); if (b) add(b); } catch (e) { toast(e instanceof Error && e.message === 'camera-denied' ? 'Kamera izni yok. Ayarlar’dan Unsaid’e kamera izni verebilirsin.' : 'Bu fotoğraf açılamadı. Başka bir tane dene.'); } };

  return (
    <Animated.View style={[{ flex: 1, paddingTop: insets.top }, st]}>
      <LinearGradient pointerEvents="none" colors={[hue.a + '2E', hue.a + '00']} style={{ position: 'absolute', left: -120, right: -120, top: -300, height: 640, borderRadius: 999 }} />
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="back" label="Geri" onPress={back} />
        <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
<Chip center tone={echo ? 'slate' : 'dashed'} label={edit && u0 ? `Yeni sürüm · ${curVersion(u0).seq + 1}` : echo ? 'Bende de · yalnızca sen' : future ? 'Gelecekteki sana' : 'Taslak · yalnızca sen'} />
          <View style={{ height: 16 }} accessibilityLiveRegion="polite">{saved && <Animated.Text entering={FadeIn.duration(300)} style={{ fontSize: 12, color: C.ink3, fontFamily: F.regular }}>Kaydedildi</Animated.Text>}</View>
        </View>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          {echo && thought && (
            <View style={{ marginTop: 6, marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingBottom: 14, paddingLeft: 2 }}>
                <LinearGradient pointerEvents="none" colors={['rgba(139,120,238,0.55)', 'rgba(139,120,238,0)']} style={{ position: 'absolute', left: 11, top: 26, bottom: -4, width: 1 }} />
                <View style={{ width: 20, height: 20, marginTop: 3, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff', shadowColor: '#C8BEFF', shadowOpacity: 0.9, shadowRadius: 7 }} />
                </View>
                <T style={{ flex: 1, fontSize: 17, lineHeight: 24, fontWeight: '500', color: C.ink2 }}>{thought.t}</T>
              </View>
              <Pressable accessibilityRole="switch" aria-checked={showTo} accessibilityState={{ checked: showTo }} onPress={() => { tick(); const v = !showTo; setShowTo(v); if (uRef.current) { const n = { ...uRef.current, showTo: v }; uRef.current = n; update(n); } }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 34, minHeight: 40 }}>
                <Switch on={showTo} small />
                <T style={{ fontSize: 14, fontWeight: '600', color: showTo ? C.ink : C.ink2 }}>Ona da göster</T>
                {showTo && <T style={{ marginLeft: 'auto', fontSize: 12, fontWeight: '600', color: noteLen > NOTE_MAX ? C.danger : C.ink3 }}>{`${noteLen}/${NOTE_MAX}`}</T>}
              </Pressable>
              {showTo && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 34, marginBottom: 12 }}>
                  <Icon name="lock" size={13} color={C.ink3} /><T style={{ fontSize: 12.5, color: C.ink3 }}>Adsız · yalnızca yazı · cevap gelmez</T>
                </View>
              )}
            </View>
          )}
          {letter && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 12, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(238,236,246,0.05)' }}>
              <Icon name="send" size={15} color={C.ink2} />
              <T style={{ fontSize: 14, fontWeight: '600', color: C.ink2 }}>Kime</T>
              <TextInput accessibilityLabel="Kime" value={to} placeholder="Örn. Kızım" placeholderTextColor={C.ink3} autoCorrect={false}
                onChangeText={v => { setTo(v); if (uRef.current) { const n = { ...uRef.current, to: v, updatedAt: now() }; uRef.current = n; update(n); } }}
                style={[{ flex: 1, minWidth: 0, paddingVertical: 4, fontSize: 16, color: C.ink, fontFamily: F.regular }, { outlineWidth: 0 } as object]} />
            </View>
          )}
          {future && (
            <View style={{ borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, marginTop: 6, marginBottom: 10, backgroundColor: 'rgba(190,175,255,0.07)', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="clock" size={16} color="#D6CCFF" />
              <Animated.Text style={{ fontFamily: F.semibold, fontSize: 18, color: C.ink }}>Gelecekteki sana</Animated.Text>
            </View>
          )}
          {!!u0?.prompt && (
            <View style={{ borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14, marginTop: 6, marginBottom: 10, backgroundColor: 'rgba(255,215,160,0.06)' }}>
              <Animated.Text style={{ fontFamily: F.semibold, fontSize: 18, color: C.ink, marginTop: 3 }}>{u0.prompt}</Animated.Text>
            </View>
          )}
          <BlockEditor ref={editor} blocks={blocks} onChange={bl => change(bl)} fontSize={FS} lineHeight={LH} autoFocus
            placeholder={echo ? 'Seninki…' : letter ? (to.trim() ? `Sevgili ${to.trim()}…` : 'Ona söylemek istediğin…') : future ? 'Sevgili gelecekteki ben…' : u0?.prompt ? 'Aklına gelen ilk şey…' : 'Aklında ne var?'}
            onEditDrawing={bid => { Keyboard.dismiss(); setDraw({ bid }); }} />
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginHorizontal: 12, padding: 6 }}>
          {([['text', 'Yazı'], ['image', 'Fotoğraf'], ['mic', 'Ses'], ['pen', 'Çizim']] as [IconName, string][]).map(([ic, label]) => (
            <Pressable key={ic} accessibilityRole="button" accessibilityLabel={label}
              onPress={() => { if (ic === 'image') void photo(); else if (ic === 'mic') { Keyboard.dismiss(); setVoice(true); } else if (ic === 'pen') { Keyboard.dismiss(); setDraw({ bid: null }); } else change(ensureTrailingText(blocks)); }}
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

      {voice && <VoiceSheet onClose={() => setVoice(false)} onAdd={b => { setVoice(false); add(b); }} />}
      {draw && (
        <DrawScreen initial={draw.bid ? blocks.find(b => b.id === draw.bid)?.strokes : undefined} onCancel={() => setDraw(null)}
          onDone={(strokes, aspect) => {
            const bid = draw.bid; setDraw(null);
            if (!strokes.length) return;
            if (bid) change(blocks.map(b => (b.id === bid ? { ...b, strokes, aspect } : b)), true);
            else add({ id: uid(), type: 'drawing', strokes, aspect });
          }} />
      )}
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
