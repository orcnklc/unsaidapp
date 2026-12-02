// v3's demo voice: a soft three-note chord with a slow swell, as a 16-bit mono WAV.
export function makeWav(sec = 4, sr = 16000): Uint8Array {
  const n = sec * sr; const buf = new ArrayBuffer(44 + n * 2); const v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / sr; const env = Math.min(1, t / 0.5) * Math.min(1, (sec - t) / 0.9);
    const s = (Math.sin(2 * Math.PI * 220 * t) * 0.5 + Math.sin(2 * Math.PI * 277.18 * t) * 0.3 + Math.sin(2 * Math.PI * 329.63 * t) * 0.22) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.45 * t));
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s * env * 0.32)) * 32767, true);
  }
  return new Uint8Array(buf);
}
