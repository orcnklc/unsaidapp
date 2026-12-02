// Web: v3's own WebAudio recipe.
import { SFX, type Sfx } from '../domain/synth.ts';
let ctx: AudioContext | null = null;
export function playSfx(kind: Sfx) {
  try {
    const W = globalThis as unknown as { AudioContext?: typeof AudioContext };
    if (!W.AudioContext) return;
    ctx = ctx || new W.AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
    const a = ctx;
    for (const p of SFX[kind]) {
      const t0 = a.currentTime + p.at, v = a.createGain();
      if (p.kind === 'tone') {
        const o = a.createOscillator(); o.type = p.type; o.frequency.setValueAtTime(p.f, t0); if (p.to) o.frequency.exponentialRampToValueAtTime(p.to, t0 + p.d);
        v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(p.g, t0 + 0.006); v.gain.exponentialRampToValueAtTime(0.0001, t0 + p.d);
        o.connect(v).connect(a.destination); o.start(t0); o.stop(t0 + p.d + 0.05);
      } else {
        const N = Math.floor(a.sampleRate * p.d), b = a.createBuffer(1, N, a.sampleRate), ch = b.getChannelData(0);
        for (let i = 0; i < N; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / N);
        const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(p.from, t0); f.frequency.exponentialRampToValueAtTime(p.to, t0 + p.d);
        v.gain.setValueAtTime(p.g, t0); v.gain.exponentialRampToValueAtTime(0.0001, t0 + p.d);
        s.connect(f).connect(v).connect(a.destination); s.start(t0);
      }
    }
  } catch { /* sound is a nicety */ }
}
export function preloadSfx() {}
