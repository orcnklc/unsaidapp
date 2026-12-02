import { forwardRef, useImperativeHandle, useRef, type ComponentRef } from 'react';
import { View, type LayoutRectangle } from 'react-native';
import type { Word } from './fx';
import { T } from './kit';

export type WordMirrorRef = { measure(cb: (words: Word[]) => void, screenH: number): void };

/**
 * An invisible copy of the text, word by word, laid over the input, so we know where every word sits
 * on screen when Bitti is pressed (v3 measures each word the same way before they fly into the star).
 */
export const WordMirror = forwardRef<WordMirrorRef, { text: string; fontSize: number; lineHeight: number; top?: number }>(function WordMirror({ text, fontSize, lineHeight, top = 0 }, ref) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const layouts = useRef<Record<number, LayoutRectangle>>({});
  const pieces = text.split(/(\n)/).flatMap(p => (p === '\n' ? ['\n'] : p.split(/(\s+)/).filter(w => w && !/^\s+$/.test(w))));
  useImperativeHandle(ref, () => ({
    measure(cb, H) {
      if (!box.current) { cb([]); return; }
      box.current.measureInWindow((mx, my) => {
        const words: Word[] = [];
        pieces.forEach((w, i) => { const l = layouts.current[i]; if (w !== '\n' && l && my + l.y + l.height > 0 && my + l.y < H) words.push({ text: w, x: mx + l.x, y: my + l.y, w: l.width, h: l.height }); });
        cb(words);
      });
    },
  }));
  return (
    <View ref={box} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top, flexDirection: 'row', flexWrap: 'wrap', opacity: 0 }}>
      {pieces.map((w, i) => w === '\n'
        ? <View key={i} style={{ width: '100%', height: 0 }} />
        : <T key={i} onLayout={e => { layouts.current[i] = e.nativeEvent.layout; }} style={{ fontSize, lineHeight, fontWeight: '300' }}>{w + ' '}</T>)}
    </View>
  );
});
