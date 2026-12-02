import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { drawSky, makeField, makeGalaxy, type Painter, type RGB } from './engine';
import { useSky } from './SkyContext';

const css = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Web twin of the sky: the same engine on a 2D canvas. */
export function Sky() {
  const { width: W, height: H } = useWindowDimensions();
  const still = useReducedMotion();
  const { cam, galaxy, warp } = useSky();
  const field = useMemo(() => makeField(), []);
  const gals = useMemo(() => ({ me: makeGalaxy('me'), human: makeGalaxy('human'), past: makeGalaxy('past') }), []);
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d')!; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let raf = 0, last = 0, travel = 0;
    const p: Painter = {
      color: c => { ctx.fillStyle = css(c, 1); },
      alpha: a => { ctx.globalAlpha = a; },
      dot: (x, y, r) => { if (r < 0.8) ctx.fillRect(x - r, y - r, r * 2, r * 2); else { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); } },
      glow: (x, y, R, stops) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, R); stops.forEach(([o, c, a]) => g.addColorStop(o, css(c, a)));
        ctx.globalAlpha = 1; const f = ctx.fillStyle; ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2); ctx.fillStyle = f;
      },
      streak: (x, y, tx, ty, a) => {
        const g = ctx.createLinearGradient(x, y, tx, ty); g.addColorStop(0, css([255, 255, 255], a)); g.addColorStop(1, css([255, 255, 255], 0));
        ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
      },
    };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (t - last < 30) return;
      const dt = Math.min(3, (t - last) / 16.7) || 1; last = t;
      if (!still) { const w = warp.get(); travel += (w + 0.00022) * dt; warp.set(w * 0.935); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#050509'; ctx.fillRect(0, 0, W, H);
      const gv = galaxy.get();
      drawSky(p, t, W, H, field, travel, cam.get(), gv, gv ? gals[gv.kind] : null, still);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [W, H, still, cam, galaxy, warp, field, gals]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050509' }]} pointerEvents="none">
      <canvas ref={ref} style={{ width: W, height: H, display: 'block' }} />
    </View>
  );
}
