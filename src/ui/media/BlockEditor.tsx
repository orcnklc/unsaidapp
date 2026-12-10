import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { Block } from '../../domain/types.ts';
import { uid } from '../../domain/rules.ts';
import type { Word } from '../fx';
import { Icon } from '../Icon';
import { T, tick } from '../kit';
import { SPRING } from '../motion';
import { C, F } from '../theme';
import { WordMirror, type WordMirrorRef } from '../WordMirror';
import { Photo } from './Blocks';
import { DrawingView } from './Drawing';
import { VoicePlayer } from './Player';

/** there is always an empty line to keep writing after the last attachment */
export function ensureTrailingText(bl: Block[]): Block[] {
  const last = bl[bl.length - 1];
  return !last || last.type !== 'text' ? [...bl, { id: uid(), type: 'text', text: '' }] : bl;
}
/** v3's addBlock: a new attachment goes before the empty trailing line */
export function withAdded(bl: Block[], b: Block): Block[] {
  const last = bl[bl.length - 1];
  const next = last && last.type === 'text' && !last.text?.trim() ? [...bl.slice(0, -1), b, last] : [...bl, b];
  return ensureTrailingText(next);
}

export type EditorRef = { measure(cb: (words: Word[]) => void, screenH: number): void };

type Props = {
  blocks: Block[];
  onChange(bl: Block[]): void;
  fontSize: number;
  lineHeight: number;
  placeholder: string;
  placeholderColor?: string;
  autoFocus?: boolean;
  onEditDrawing(id: string): void;
};

/** The writing area of both writers: text, photos, voice and drawings, in order. */
export const BlockEditor = forwardRef<EditorRef, Props>(function BlockEditor({ blocks, onChange, fontSize, lineHeight, placeholder, placeholderColor = C.ink3, autoFocus, onEditDrawing }, ref) {
  const mirrors = useRef<Record<string, WordMirrorRef | null>>({});
  const [w, setW] = useState(0);
  useImperativeHandle(ref, () => ({
    measure(cb, H) {
      const texts = blocks.filter(b => b.type === 'text' && b.text?.trim());
      if (!texts.length) { cb([]); return; }
      const all: Word[] = []; let left = texts.length;
      texts.forEach(b => {
        const m = mirrors.current[b.id];
        if (!m) { if (--left === 0) cb(all); return; }
        m.measure(ws => { all.push(...ws); if (--left === 0) cb(all); }, H);
      });
    },
  }));
  const firstText = blocks.findIndex(b => b.type === 'text');
  const set = (id: string, patch: Partial<Block>) => onChange(blocks.map(b => (b.id === id ? { ...b, ...patch } : b)));
  const removeBlock = (id: string) => { tick(); onChange(ensureTrailingText(blocks.filter(b => b.id !== id))); };

  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)}>
      {blocks.map((b, i) => {
        if (b.type === 'text') {
          return (
            <View key={b.id}>
              <TextInput multiline autoFocus={autoFocus && i === blocks.length - 1} value={b.text ?? ''} onChangeText={t => set(b.id, { text: t })} accessibilityLabel="Yazı"
                placeholder={i === firstText ? placeholder : 'Devam et…'} placeholderTextColor={placeholderColor}
                style={{ minHeight: i === firstText ? lineHeight * 4.5 : lineHeight + 12, color: C.ink, fontSize, lineHeight, fontFamily: F.light, textAlignVertical: 'top', paddingHorizontal: 0, paddingVertical: 6, outlineWidth: 0, outlineStyle: 'none' } as object} />
              <WordMirror ref={r => { mirrors.current[b.id] = r; }} text={b.text ?? ''} fontSize={fontSize} lineHeight={lineHeight} top={6} />
            </View>
          );
        }
        return (
          <Animated.View key={b.id} entering={ZoomIn.duration(500).easing(SPRING)} style={{ marginVertical: 10 }}>
            {b.type === 'photo' && <Photo id={b.assetId!} aspect={b.aspect} maxH={200} />}
            {b.type === 'voice' && <VoicePlayer assetId={b.assetId!} duration={b.duration} padRight={56} />}
            {b.type === 'drawing' && w > 0 && <DrawingView strokes={b.strokes ?? []} aspect={b.aspect} width={w} />}
            {b.type === 'drawing' && (
              <Pressable accessibilityRole="button" accessibilityLabel="Çizimi düzenle" onPress={() => { tick(); onEditDrawing(b.id); }}
                style={{ position: 'absolute', top: 8, right: 52, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(18,18,27,0.78)', justifyContent: 'center' }}>
                <T style={{ fontSize: 13, fontWeight: '600' }}>Düzenle</T>
              </Pressable>
            )}
            <Animated.View entering={FadeIn.delay(200)} style={{ position: 'absolute', top: b.type === 'voice' ? 10 : 8, right: 8 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Bu eki kaldır" onPress={() => removeBlock(b.id)}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(18,18,27,0.78)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={16} />
              </Pressable>
            </Animated.View>
          </Animated.View>
        );
      })}
    </View>
  );
});
