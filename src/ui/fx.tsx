import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { F } from './theme';

/* ------------------------------------------------------------------
 * Two v3 effects that float above every screen:
 *  - condense: what you wrote gathers, word by word, into one star
 *  - particles: a sparkle burst (a star is born) or dust rising (Unut)
 * ------------------------------------------------------------------ */

export type Word = { text: string; x: number; y: number; w: number; h: number };
export type WordStyle = { fontSize: number; lineHeight: number; color: string };
type Dot = { x: number; y: number; dx: number; dy: number; r: number; d: number; col: string };
type Burst = { k: number; kind: 'sparkle' | 'rise'; dots: Dot[] };
type Condense = { k: number; words: Word[]; style: WordStyle; target: { x: number; y: number } | null };

type FX = {
  /** put the words on screen exactly where they were typed */
  condenseStart(words: Word[], style: WordStyle): void;
  /** fly them into (x, y); returns how long that takes in ms */
  condenseTo(x: number, y: number): number;
  burst(kind: Burst['kind'], x: number, y: number, o?: { n?: number; w?: number; h?: number; colors?: string[] }): void;
};
const Ctx = createContext<FX>({ condenseStart: () => {}, condenseTo: () => 0, burst: () => {} });
export const useFX = () => useContext(Ctx);

const DUR = 680;
export const condenseTotal = (n: number) => DUR + n * (n ? Math.min(16, 300 / n) : 0);

export function FXProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const [cd, setCd] = useState<Condense | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const condenseStart = useCallback((words: Word[], style: WordStyle) => { if (!reduce) setCd({ k: Date.now(), words: words.slice(0, 90), style, target: null }); }, [reduce]);
  const condenseTo = useCallback((x: number, y: number) => {
    let total = 0;
    setCd(c => { if (!c) return c; total = condenseTotal(c.words.length); setTimeout(() => setCd(cur => (cur && cur.k === c.k ? null : cur)), total + 60); return { ...c, target: { x, y } }; });
    return total;
  }, []);
  const burst = useCallback((kind: Burst['kind'], x: number, y: number, o: { n?: number; w?: number; h?: number; colors?: string[] } = {}) => {
    if (reduce) return;
    const b: Burst = { k: Date.now() + Math.random(), kind, dots: makeDots(kind, x, y, o.n ?? 30, o.w, o.h) };
    setBursts(l => [...l, b]); setTimeout(() => setBursts(l => l.filter(z => z !== b)), kind === 'rise' ? 2600 : 1300);
  }, [reduce]);
  const v = useMemo(() => ({ condenseStart, condenseTo, burst }), [condenseStart, condenseTo, burst]);
  return (
    <Ctx.Provider value={v}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 200 }]}>
        {cd && cd.words.map((w, i) => <FlyWord key={`${cd.k}-${i}`} w={w} i={i} n={cd.words.length} style={cd.style} target={cd.target} />)}
        {bursts.map(b => <Particles key={b.k} b={b} />)}
      </View>
    </Ctx.Provider>
  );
}

function FlyWord({ w, i, n, style, target }: { w: Word; i: number; n: number; style: WordStyle; target: { x: number; y: number } | null }) {
  const p = useSharedValue(0);
  const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
  const dx = target ? target.x - cx : 0, dy = target ? target.y - cy : 0;
  const bend = (i % 2 ? 1 : -1) * Math.min(70, Math.hypot(dx, dy) * 0.18);
  useEffect(() => {
    if (!target) return;
    const step = n ? Math.min(16, 300 / n) : 0;
    p.set(withDelay(i * step, withTiming(1, { duration: DUR, easing: Easing.bezier(0.6, 0, 0.35, 1) })));
  }, [target, i, n, p]);
  const st = useAnimatedStyle(() => {
    const t = p.get();
    // 0 → .5: drift along a curve and shrink a little; .5 → 1: fall into the star and vanish
    const a = Math.min(1, t / 0.5), b = Math.max(0, (t - 0.5) / 0.5);
    const tx = t <= 0.5 ? a * (dx * 0.45 + bend) : dx * 0.45 + bend + b * (dx * 0.55 - bend);
    const ty = t <= 0.5 ? a * dy * 0.45 : dy * 0.45 + b * dy * 0.55;
    const sc = t <= 0.5 ? 1 - a * 0.28 : 0.72 - b * 0.68;
    const op = t <= 0.5 ? 1 - a * 0.05 : 0.95 * (1 - b);
    return { opacity: op, transform: [{ translateX: tx }, { translateY: ty }, { scale: sc }] };
  });
  return (
    <Animated.Text style={[{ position: 'absolute', left: w.x, top: w.y, fontFamily: F.light, fontSize: style.fontSize, lineHeight: style.lineHeight, color: style.color }, st]}>{w.text}</Animated.Text>
  );
}

const SPACE = ['#FFFFFF', '#FFFFFF', '#EEEAFF', '#FFF2E2'];
/** v3's particles in the space edition: tiny white sparks with a faint halo */
function makeDots(kind: Burst['kind'], bx: number, by: number, n: number, bw?: number, bh?: number): Dot[] {
  return Array.from({ length: kind === 'rise' ? Math.min(70, n) : n }, (_, i) => {
    const col = SPACE[i % SPACE.length];
    if (kind === 'sparkle') { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 110; return { x: bx, y: by, dx: Math.cos(a) * sp, dy: Math.sin(a) * sp + 20, r: 0.6 + Math.random() * 1.2, d: 600 + Math.random() * 500, col }; }
    const w = bw ?? 220, h = bh ?? 220;
    return { x: bx + (Math.random() - 0.5) * w, y: by + (Math.random() - 0.5) * h, dx: (Math.random() - 0.5) * 40, dy: -(60 + Math.random() * 200), r: 0.7 + Math.random() * 1.7, d: 1400 + Math.random() * 1100, col };
  });
}
function Particles({ b }: { b: Burst }) {
  return <>{b.dots.map((q, i) => <DotAnim key={i} {...q} />)}</>;
}
function DotAnim({ x, y, dx, dy, r, d, col }: Dot) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withTiming(1, { duration: d, easing: Easing.out(Easing.quad) })); }, [t, d]);
  return <DotView t={t} x={x} y={y} dx={dx} dy={dy} r={r} col={col} />;
}
function DotView({ t, x, y, dx, dy, r, col }: { t: SharedValue<number>; x: number; y: number; dx: number; dy: number; r: number; col: string }) {
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, (1 - t.get()) * 1.4), transform: [{ translateX: dx * t.get() }, { translateY: dy * t.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - r * 4, top: y - r * 4, width: r * 8, height: r * 8, alignItems: 'center', justifyContent: 'center' }, st]}>
      <View style={{ position: 'absolute', width: r * 8, height: r * 8, borderRadius: r * 4, backgroundColor: col, opacity: 0.18 }} />
      <View style={{ width: r * 2, height: r * 2, borderRadius: r, backgroundColor: col, shadowColor: col, shadowOpacity: 1, shadowRadius: 4 }} />
    </Animated.View>
  );
}
