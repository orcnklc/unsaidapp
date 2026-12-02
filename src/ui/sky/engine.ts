// The night sky behind every screen, ported from the v3 demo's canvas engine.
// Pure math: it builds star and galaxy data once, then draws a frame through a small
// painter interface, so the same code feeds Skia on the phone and a 2D canvas on the web.
// Functions marked 'worklet' also run on the UI thread.

export type RGB = [number, number, number];
export type Painter = {
  color(c: RGB): void;
  alpha(a: number): void;
  dot(x: number, y: number, r: number): void;
  glow(x: number, y: number, R: number, stops: [number, RGB, number][]): void;
  streak(x: number, y: number, tx: number, ty: number, a: number): void;
};
export type GalaxyKind = 'me' | 'human' | 'past';
export type Galaxy = { kind: GalaxyKind; x: number; y: number; z: number; a: number };

// Flat arrays: cheap to copy to the UI thread once.
export type Field = { x: number[]; y: number[]; z: number[]; b: number[]; ph: number[]; c: number[] };
export type GalaxyPts = { R: number[]; A: number[]; w: number[]; ph: number[]; r: number[]; a: number[]; c: number[] };

export const PALETTE: RGB[] = [
  [255, 255, 255], [207, 196, 255], [255, 226, 184], // field
  [255, 232, 200], [208, 200, 255], [182, 206, 255], // human galaxy
  [255, 214, 232], [214, 200, 255], [255, 236, 200], [255, 226, 236], // your galaxy
  [255, 212, 166], [255, 236, 214], [255, 190, 150], // past
];

function seeded(seed: number) {
  let sd = seed;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
  return { rnd, gauss };
}

export function makeField(n = 560): Field {
  const { rnd } = seeded(97);
  const f: Field = { x: [], y: [], z: [], b: [], ph: [], c: [] };
  for (let i = 0; i < n; i++) {
    f.x.push(rnd() * 2 - 1); f.y.push(rnd() * 2 - 1); f.z.push(rnd()); f.b.push(0.3 + rnd() * 0.7); f.ph.push(rnd() * 6.28);
    f.c.push(rnd() < 0.14 ? (rnd() < 0.5 ? 1 : 2) : 0);
  }
  return f;
}

type P = { x: number; y: number; r: number; a: number; c: number };
function human(): P[] {
  const { rnd, gauss } = seeded(11); const pts: P[] = [];
  for (let i = 0; i < 560; i++) { const r = Math.abs(gauss()) * 165, a = rnd() * 6.283; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.92, r: 0.5 + rnd() * 1.2, a: 0.35 + rnd() * 0.6, c: rnd() < 0.65 ? 3 : 0 }); }
  for (let arm = 0; arm < 6; arm++) {
    const base = ((-90 + arm * 60) * Math.PI) / 180 - 1.16;
    for (let i = 0; i < 300; i++) {
      const t = Math.pow(rnd(), 0.85), rr = 110 + 1320 * t, th = base + t * 2.2, sp = 36 + 150 * t;
      pts.push({ x: Math.cos(th) * rr + gauss() * sp, y: Math.sin(th) * rr + gauss() * sp, r: 0.35 + rnd() * 1.05, a: (0.2 + rnd() * 0.6) * (1 - t * 0.45), c: rnd() < 0.45 ? 4 : rnd() < 0.5 ? 5 : 0 });
    }
  }
  for (let i = 0; i < 420; i++) { const r = 150 + rnd() * 1600, a = rnd() * 6.283; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.3 + rnd() * 0.55, a: 0.08 + rnd() * 0.28, c: 0 }); }
  return pts;
}
function mine(): P[] {
  const { rnd, gauss } = seeded(5); const pts: P[] = []; const pal = [6, 7, 8, 0];
  for (let i = 0; i < 520; i++) { const r = Math.abs(gauss()) * (150 + rnd() * 70), a = rnd() * 6.283; pts.push({ x: Math.cos(a) * r * 1.08, y: Math.sin(a) * r * 0.86, r: 0.5 + rnd() * 1.2, a: 0.3 + rnd() * 0.6, c: rnd() < 0.6 ? 9 : 0 }); }
  const arms: [number, number, number][] = [[0.4, 1, 2.9], [2.3, 0.8, 2.4], [4.4, 0.9, 2.7], [5.6, 0.45, 1.6]];
  for (const [base, w, twist] of arms) {
    const n = Math.round(560 * w), ph = rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = Math.pow(rnd(), 0.8), rr = 80 + 1360 * t;
      const th = base + t * twist + 0.28 * Math.sin(t * 7 + ph) + 0.12 * Math.sin(t * 17 + ph * 2);
      const sp = (26 + 190 * t) * (0.6 + 0.8 * Math.abs(Math.sin(t * 5 + ph)));
      if (rnd() < 0.5 * Math.max(0, Math.sin(t * 11 + ph))) continue;
      pts.push({ x: Math.cos(th) * rr + gauss() * sp, y: Math.sin(th) * rr + gauss() * sp, r: 0.35 + rnd() * 1.05, a: (0.2 + rnd() * 0.6) * (1 - t * 0.4), c: pal[Math.floor(rnd() * pal.length)] });
    }
  }
  for (let k = 0; k < 26; k++) {
    const rr = 220 + rnd() * 1100, th = rnd() * 6.283, cx = Math.cos(th) * rr, cy = Math.sin(th) * rr, n = 8 + Math.floor(rnd() * 16), sp = 10 + rnd() * 26, col = rnd() < 0.5 ? 6 : 7;
    for (let i = 0; i < n; i++) pts.push({ x: cx + gauss() * sp, y: cy + gauss() * sp, r: 0.5 + rnd() * 1.1, a: 0.35 + rnd() * 0.5, c: rnd() < 0.3 ? 0 : col });
  }
  for (let i = 0; i < 520; i++) { const r = 150 + Math.pow(rnd(), 0.7) * 1600, a = rnd() * 6.283; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.3 + rnd() * 0.55, a: 0.06 + rnd() * 0.24, c: 0 }); }
  return pts;
}

/** Each point keeps its own orbit: inner ones turn faster, so the disk shears slowly. Sorted by colour to batch paint changes. */
export function makeGalaxy(kind: GalaxyKind): GalaxyPts {
  let pts = kind === 'me' ? mine() : human();
  if (kind === 'past') pts = pts.map((q, i) => ({ ...q, c: [10, 11, 12, 0][i % 4] }));
  pts.sort((p, q) => p.c - q.c);
  const g: GalaxyPts = { R: [], A: [], w: [], ph: [], r: [], a: [], c: [] };
  for (const q of pts) {
    const R = Math.hypot(q.x, q.y), A = Math.atan2(q.y, q.x);
    g.R.push(R); g.A.push(A); g.w.push(7 / (R + 80)); g.ph.push((R * 13.7 + A * 91) % 6.283); g.r.push(q.r); g.a.push(q.a); g.c.push(q.c);
  }
  return g;
}

const CORE: Record<GalaxyKind, [number, RGB, number][]> = {
  me: [[0, [255, 214, 232], 0.2], [0.4, [200, 180, 255], 0.08], [1, [0, 0, 0], 0]],
  past: [[0, [255, 204, 150], 0.26], [0.4, [255, 170, 120], 0.08], [1, [0, 0, 0], 0]],
  human: [[0, [255, 228, 196], 0.22], [0.35, [190, 170, 255], 0.07], [1, [0, 0, 0], 0]],
};

/** Draw one frame. t in ms. travel moves the field toward you; cam (x, y, z) follows the board. */
export function drawSky(p: Painter, t: number, W: number, H: number, f: Field, travel: number, cam: { x: number; y: number; z: number },
  gal: Galaxy | null, gp: GalaxyPts | null, still: boolean) {
  'worklet';
  const F = Math.max(W, H) * 0.5, cx = W / 2, cy = H / 2;
  // aurora: a faint violet bloom low in the sky
  p.glow(W * 0.5, H * 0.64, Math.max(W, H) * 0.62, [[0, [110, 90, 210], 0.14], [1, [5, 5, 9], 0]]);
  const camX = (-0.05 * cam.x) / F, camY = (-0.05 * cam.y) / F, T = Math.log(Math.max(0.05, cam.z)) * 0.2 + travel;
  let cur = -1;
  for (let i = 0; i < f.x.length; i++) {
    const z = 0.035 + (((((f.z[i] - T) % 1) + 1) % 1) * 0.965);
    const X = (((((f.x[i] - camX) + 1) % 2) + 2) % 2) - 1, Y = (((((f.y[i] - camY) + 1) % 2) + 2) % 2) - 1;
    const sx = cx + (X * F) / z, sy = cy + (Y * F) / z;
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    const near = 1 - z, r = Math.min(2.4, 0.35 + f.b[i] * near * 1.9);
    if (f.c[i] !== cur) { cur = f.c[i]; p.color(PALETTE[cur]); }
    p.alpha(Math.min(1, f.b[i] * (0.25 + near * 1.1)) * (still ? 1 : 0.7 + 0.3 * Math.sin(t / 900 + f.ph[i])));
    p.dot(sx, sy, r < 1 ? r * 0.6 : r / 1.6);
  }
  if (gal && gp && gal.a > 0.02) {
    const ts = still ? 0 : t / 1000, z = gal.z, rs = Math.min(1.7, 0.55 + z * 0.7), spin = gal.kind === 'me' ? 1 : 0.45;
    const stops = CORE[gal.kind].map(([o, c, a]) => [o, c, a * gal.a] as [number, RGB, number]);
    p.glow(gal.x, gal.y, 420 * z, stops);
    cur = -1;
    for (let i = 0; i < gp.R.length; i++) {
      const an = gp.A[i] + gp.w[i] * ts * spin, sx = gal.x + Math.cos(an) * gp.R[i] * z, sy = gal.y + Math.sin(an) * gp.R[i] * z;
      if (sx < -6 || sx > W + 6 || sy < -6 || sy > H + 6) continue;
      if (gp.c[i] !== cur) { cur = gp.c[i]; p.color(PALETTE[cur]); }
      p.alpha(gp.a[i] * gal.a * (0.74 + 0.26 * Math.sin(ts * 1.1 + gp.ph[i])));
      const r = gp.r[i] * rs; p.dot(sx, sy, r < 1 ? r * 0.6 : r / 1.6);
    }
  }
  if (!still) {
    // a shooting star now and then: one per 11 s cycle, its path picked from the cycle number
    const cyc = Math.floor(t / 11000), ph = (t % 11000) / 16.7;
    if (ph < 36) {
      const h1 = Math.sin(cyc * 12.9898) * 43758.5453, h2 = Math.sin(cyc * 78.233) * 12345.678;
      const fr1 = h1 - Math.floor(h1), fr2 = h2 - Math.floor(h2);
      const vx = 7 + fr1 * 5, vy = 2.5 + fr2 * 2.5, x = fr1 * W * 0.7 + vx * ph, y = fr2 * H * 0.35 + vy * ph;
      p.streak(x, y, x - vx * 11, y - vy * 11, 0.55 * (1 - ph / 36));
    }
  }
}
