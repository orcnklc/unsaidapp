import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Picture, Skia, TileMode, createPicture, useClock, vec, type SkPicture } from '@shopify/react-native-skia';
import { useDerivedValue, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { drawSky, makeField, makeGalaxy, type Painter, type RGB } from './engine';
import { useSky } from './SkyContext';

const rgba = (c: RGB, a: number) => {
  'worklet';
  return Skia.Color(`rgba(${c[0]},${c[1]},${c[2]},${a})`);
};

/** The living night sky behind every screen (Skia, drawn on the UI thread, ~30 fps). */
export function Sky() {
  const { width: W, height: H } = useWindowDimensions();
  const still = useReducedMotion();
  const { cam, galaxy, warp } = useSky();
  const field = useMemo(() => makeField(), []);
  const gals = useMemo(() => ({ me: makeGalaxy('me'), human: makeGalaxy('human'), past: makeGalaxy('past') }), []);
  const clock = useClock();
  const st = useSharedValue({ last: -1e9, travel: 0, pic: null as SkPicture | null });

  const picture = useDerivedValue(() => {
    const t = clock.value, s = st.value;
    if (s.pic && t - s.last < 32) return s.pic;
    const dt = Math.min(3, (t - s.last) / 16.7) || 1;
    let travel = s.travel;
    if (!still) { travel += (warp.value + 0.00022) * dt; warp.value = warp.value * 0.935; }
    const pic = createPicture(canvas => {
      const paint = Skia.Paint(); paint.setAntiAlias(true);
      const p: Painter = {
        color: c => paint.setColor(rgba(c, 1)),
        alpha: a => paint.setAlphaf(a),
        dot: (x, y, r) => canvas.drawCircle(x, y, r, paint),
        glow: (x, y, R, stops) => {
          const g = Skia.Paint();
          g.setShader(Skia.Shader.MakeRadialGradient(vec(x, y), R, stops.map(q => rgba(q[1], q[2])), stops.map(q => q[0]), TileMode.Clamp));
          canvas.drawRect(Skia.XYWHRect(x - R, y - R, R * 2, R * 2), g);
        },
        streak: (x, y, tx, ty, a) => {
          const g = Skia.Paint(); g.setAntiAlias(true); g.setStrokeWidth(1.4);
          g.setShader(Skia.Shader.MakeLinearGradient(vec(x, y), vec(tx, ty), [rgba([255, 255, 255], a), rgba([255, 255, 255], 0)], null, TileMode.Clamp));
          canvas.drawLine(x, y, tx, ty, g);
        },
      };
      const gv = galaxy.value;
      drawSky(p, t, W, H, field, travel, cam.value, gv, gv ? gals[gv.kind] : null, still);
    }, { width: W, height: H });
    st.value = { last: t, travel, pic };
    return pic;
  });

  return (
    <Canvas style={[StyleSheet.absoluteFill, { backgroundColor: '#050509' }]} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}
