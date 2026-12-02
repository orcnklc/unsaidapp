// v3's sound effects, note for note: each one is a few sine/triangle/square tones and noise sweeps.
// On the phone they are rendered once into small WAV files; on the web, WebAudio plays the same recipe.
export type ToneSpec = { kind: 'tone'; f: number; d: number; g: number; type: 'sine' | 'triangle' | 'square'; at: number; to: number | null };
export type NoiseSpec = { kind: 'noise'; d: number; g: number; from: number; to: number; at: number };
export type Sfx = 'tick' | 'select' | 'pop' | 'success' | 'seal' | 'open' | 'light' | 'release' | 'error' | 'whoosh' | 'comet';

const t = (f: number, d = 0.25, o: Partial<Omit<ToneSpec, 'kind' | 'f' | 'd'>> = {}): ToneSpec => ({ kind: 'tone', f, d, g: o.g ?? 0.05, type: o.type ?? 'sine', at: o.at ?? 0, to: o.to ?? null });
const n = (d = 0.6, o: Partial<Omit<NoiseSpec, 'kind' | 'd'>> = {}): NoiseSpec => ({ kind: 'noise', d, g: o.g ?? 0.05, from: o.from ?? 2400, to: o.to ?? 300, at: o.at ?? 0 });

export const SFX: Record<Sfx, (ToneSpec | NoiseSpec)[]> = {
  tick: [t(1500, 0.035, { g: 0.014, type: 'triangle' })],
  select: [t(880, 0.1, { g: 0.03, type: 'triangle' })],
  pop: [t(620, 0.14, { g: 0.035, to: 980 })],
  success: [t(784, 0.35, { g: 0.045, type: 'triangle' }), t(1175, 0.5, { g: 0.035, type: 'triangle', at: 0.09 })],
  seal: [t(210, 0.8, { g: 0.09, to: 140 }), t(420, 0.55, { g: 0.025, type: 'triangle', at: 0.02 })],
  open: [523, 659, 784, 1047].map((f, i) => t(f, 0.55, { g: 0.035, type: 'triangle', at: i * 0.075 })),
  light: [t(1568, 0.9, { g: 0.03 }), t(2093, 1.1, { g: 0.022, at: 0.07 }), t(2637, 1.2, { g: 0.014, at: 0.14 })],
  release: [n(1, { g: 0.05, from: 2800, to: 180 }), t(330, 1, { g: 0.02, to: 160, at: 0.05 })],
  error: [t(330, 0.12, { g: 0.03, type: 'square' }), t(247, 0.18, { g: 0.03, type: 'square', at: 0.11 })],
  whoosh: [n(0.35, { g: 0.025, from: 700, to: 2600 })],
  comet: [t(1700, 0.9, { g: 0.016, to: 2700 })],
};

/** Renders a recipe to 16-bit mono PCM WAV bytes (the same envelopes WebAudio uses: 6 ms attack, exponential fade). */
export function renderWav(parts: (ToneSpec | NoiseSpec)[], sr = 22050, gain = 6): Uint8Array {
  const len = Math.ceil(sr * (Math.max(...parts.map(p => p.at + p.d)) + 0.06));
  const out = new Float32Array(len);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const p of parts) {
    const s0 = Math.floor(p.at * sr), N = Math.floor(p.d * sr);
    if (p.kind === 'tone') {
      let ph = 0;
      for (let i = 0; i < N && s0 + i < len; i++) {
        const u = i / N, f = p.to ? p.f * Math.pow(p.to / p.f, u) : p.f;
        ph += (2 * Math.PI * f) / sr;
        const x = ph % (2 * Math.PI) / (2 * Math.PI);
        const w = p.type === 'sine' ? Math.sin(ph) : p.type === 'triangle' ? 4 * Math.abs(x - 0.5) - 1 : x < 0.5 ? 1 : -1;
        const tt = i / sr, env = tt < 0.006 ? (tt / 0.006) * p.g : p.g * Math.pow(0.0001 / p.g, (tt - 0.006) / Math.max(0.001, p.d - 0.006));
        out[s0 + i] += w * env;
      }
    } else {
      // band-passed noise sweeping from → to: a simple two-pole resonator following the sweep
      let y1 = 0, y2 = 0;
      for (let i = 0; i < N && s0 + i < len; i++) {
        const u = i / N, fc = p.from * Math.pow(p.to / p.from, u), r = 0.92, c = 2 * r * Math.cos((2 * Math.PI * fc) / sr);
        const x = (rnd() * 2 - 1) * (1 - u);
        const y = x * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y;
        out[s0 + i] += y * 4 * p.g * Math.pow(0.0001 / p.g, u);
      }
    }
  }
  const buf = new ArrayBuffer(44 + len * 2), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, out[i] * gain)) * 32767, true);
  return new Uint8Array(buf);
}
