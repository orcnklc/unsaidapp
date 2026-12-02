import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { InkColor, Stroke } from '../../domain/types.ts';
import { Chip, IconBtn, T, tick } from '../kit';
import { C } from '../theme';
import { INK, StrokesSvg } from './Drawing';

/** v3's drawing screen: dark paper, four inks, undo / redo, clear (tap twice). */
export function DrawScreen({ initial, onCancel, onDone }: { initial?: Stroke[]; onCancel(): void; onDone(strokes: Stroke[], aspect: number): void }) {
  const insets = useSafeAreaInsets();
  const [strokes, setStrokes] = useState<Stroke[]>(initial ?? []);
  const [redo, setRedo] = useState<Stroke[]>([]);
  const [cur, setCur] = useState<Stroke | null>(null);
  const [color, setColor] = useState<InkColor>('ink');
  const [confirmClear, setConfirmClear] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const curRef = useRef<Stroke | null>(null);
  const clearT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (clearT.current) clearTimeout(clearT.current); }, []);

  const pan = usePanGesture({
    minDistance: 0, runOnJS: true,
    onBegin: e => { if (!box.w) return; const s: Stroke = { c: color, w: 4.5 / box.w, p: [[e.x / box.w, e.y / box.w]] }; curRef.current = s; setCur(s); },
    onUpdate: e => { const s = curRef.current; if (!s) return; const next = { ...s, p: [...s.p, [e.x / box.w, e.y / box.w] as [number, number]] }; curRef.current = next; setCur(next); },
    onFinalize: () => { const s = curRef.current; if (!s) return; curRef.current = null; setCur(null); setStrokes(l => [...l, s]); setRedo([]); },
  });

  const undo = () => { if (!strokes.length) return; tick(); setRedo(r => [...r, strokes[strokes.length - 1]]); setStrokes(l => l.slice(0, -1)); };
  const again = () => { if (!redo.length) return; tick(); setStrokes(l => [...l, redo[redo.length - 1]]); setRedo(r => r.slice(0, -1)); };
  const clear = () => {
    if (!strokes.length) return;
    if (!confirmClear) {
      setConfirmClear(true); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      clearT.current = setTimeout(() => setConfirmClear(false), 3000); return;
    }
    setRedo([...strokes].reverse()); setStrokes([]); setConfirmClear(false);
  };

  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[StyleSheet.absoluteFill, { zIndex: 80, backgroundColor: C.bg, paddingTop: insets.top }]}>
      <View style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <IconBtn name="close" label="Çizimden çık" onPress={onCancel} />
        <View style={{ flex: 1, alignItems: 'center' }}><Chip center icon="pen" label="Çizim" /></View>
        <Pressable accessibilityRole="button" onPress={() => { tick(); onDone(strokes, box.w && box.h ? box.w / box.h : 1); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
          <T style={{ fontSize: 16, fontWeight: '600' }}>Bitti</T>
        </Pressable>
      </View>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <GestureDetector gesture={pan}>
          <View accessibilityLabel="Çizim alanı" onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
            style={{ flex: 1, marginVertical: 6, backgroundColor: '#0B0B12', borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
            {box.w > 0 && <StrokesSvg strokes={cur ? [...strokes, cur] : strokes} W={box.w} H={box.h} />}
          </View>
        </GestureDetector>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 6, paddingBottom: 10 + insets.bottom }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconBtn name="undo" label="Geri al" onPress={undo} />
            <IconBtn name="redo" label="Yinele" onPress={again} />
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Renk" style={{ flexDirection: 'row' }}>
            {(Object.keys(INK) as InkColor[]).map(k => {
              const on = color === k;
              return (
                <Pressable key={k} accessibilityRole="radio" accessibilityLabel={`Renk ${k}`} aria-checked={on} onPress={() => { void Haptics.selectionAsync().catch(() => {}); setColor(k); }}
                  style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center', transform: [{ scale: on ? 1.15 : 1 }] }}>
                  <View style={{ width: on ? 28 : 24, height: on ? 28 : 24, borderRadius: 14, borderWidth: on ? 2 : 0, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.bg, backgroundColor: INK[k] }} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <IconBtn name="trash" label={confirmClear ? 'Emin misin? Tekrar dokun, temizlensin' : 'Çizimi temizle'} onPress={clear} style={confirmClear ? { backgroundColor: 'rgba(255,92,92,0.22)' } : undefined} />
        </View>
      </View>
    </Animated.View>
  );
}
