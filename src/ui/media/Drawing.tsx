import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { InkColor, Stroke } from '../../domain/types.ts';

export const INK: Record<InkColor, string> = { ink: '#F4F2FA', accent: '#B9A9FF', rose: '#FFB3D1', sand: '#FFD99A' };

/** v3's smoothing: quadratic curves through the midpoints, in units of the drawing's width */
export function strokePath(s: Stroke, W: number) {
  const p = s.p; if (!p.length) return '';
  let d = `M${p[0][0] * W} ${p[0][1] * W}`;
  if (p.length === 1) return d + ` L${p[0][0] * W + 0.1} ${p[0][1] * W}`;
  for (let i = 1; i < p.length - 1; i++) { const [x1, y1] = p[i], [x2, y2] = p[i + 1]; d += ` Q${x1 * W} ${y1 * W} ${((x1 + x2) / 2) * W} ${((y1 + y2) / 2) * W}`; }
  const l = p[p.length - 1]; return d + ` L${l[0] * W} ${l[1] * W}`;
}

export function StrokesSvg({ strokes, W, H }: { strokes: Stroke[]; W: number; H: number }) {
  return (
    <Svg width={W} height={H} pointerEvents="none">
      {strokes.map((s, i) => <Path key={i} d={strokePath(s, W)} stroke={INK[s.c] ?? INK.ink} strokeWidth={s.w * W} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
    </Svg>
  );
}

/** A finished drawing on its dark paper. */
export function DrawingView({ strokes, aspect = 1, width }: { strokes: Stroke[]; aspect?: number; width: number }) {
  const H = width / (aspect || 1);
  return (
    <View accessibilityRole="image" accessibilityLabel="Çizim" style={{ width, height: H, borderRadius: 24, overflow: 'hidden', backgroundColor: '#0B0B12', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
      <StrokesSvg strokes={strokes} W={width} H={H} />
    </View>
  );
}
