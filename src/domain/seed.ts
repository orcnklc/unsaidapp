// "Örnek Unsaid'lerle dene": the same sample universe as the v3 demo.
import type { AppState, Block, Stroke, Unsaid, Version } from './types.ts';
import { DAY, HUE_COUNT, spiralPos, uid } from './rules.ts';

/** v3's sample drawing: a wave, a sun, a thin line */
export function demoStrokes(): Stroke[] {
  const wave: Stroke = { c: 'accent', w: 0.012, p: [] }; for (let i = 0; i <= 40; i++) { const x = 0.08 + i * 0.021; wave.p.push([x, 0.62 + Math.sin(i / 4) * 0.06]); }
  const sun: Stroke = { c: 'sand', w: 0.012, p: [] }; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; sun.p.push([0.68 + Math.cos(a) * 0.12, 0.3 + Math.sin(a) * 0.12]); }
  const line2: Stroke = { c: 'rose', w: 0.008, p: [] }; for (let i = 0; i <= 40; i++) { const x = 0.1 + i * 0.02; line2.p.push([x, 0.78 + Math.sin(i / 3 + 1) * 0.03]); }
  return [wave, sun, line2];
}

/** `voiceId`: the demo sound, already saved as a file by the caller (it is the only side effect). */
export function seedDemo(app: AppState, t: number, tz: string, voiceId?: string, live = false): { list: Unsaid[]; app: AppState } {
  const T = (text: string): Block => ({ id: uid(), type: 'text', text });
  const V = (seq: number, at: number, blocks: Block[]): Version => ({ id: uid(), seq, createdAt: at, blocks });
  let hi = 0;
  const base = (o: Partial<Unsaid> & { createdAt: number }): Unsaid => ({
    id: uid(), state: 'kept', versions: [], draft: null, reflections: [], shares: [], reminder: null, public: null, demo: true,
    hue: hi++ % HUE_COUNT, updatedAt: o.createdAt, pos: { x: 0, y: 0 }, ...o,
  });
  const D = DAY;
  const list = [
    base({ createdAt: t - 62 * D, versions: [V(1, t - 62 * D, [T('Doğru kararı verip vermediğimi bilmiyorum.\nO şehirden ayrılmak hem bir kaçış hem bir başlangıç gibiydi.')])], reflections: [{ id: uid(), versionSeq: 1, createdAt: t - 6 * D, text: 'Şimdi neden gitmek zorunda olduğumu anlıyorum.' }] }),
    base({ createdAt: t - 55 * D, state: 'sealed', sealedUntil: t + 29 * D, sealedAt: t - 55 * D, sealTz: tz, versions: [V(1, t - 55 * D, [T('Babama: Seninle ne kadar gurur duyduğumu hiç söyleyemedim. Belki bir gün bunu sesli okurum.')])] }),
    ...(voiceId ? [base({ createdAt: t - 40 * D, versions: [V(1, t - 40 * D, [{ id: uid(), type: 'voice', assetId: voiceId, duration: 5 }])] })] : []),
    base({ createdAt: t - 33 * D, state: 'sealed', sealedUntil: t - 1 * D, sealedAt: t - 33 * D, sealTz: tz, versions: [V(1, t - 33 * D, [T('Bir ay sonraki bana: Umarım hâlâ sabahları yürüyorsundur. Umarım kendine biraz daha nazik davranıyorsundur.')])] }),
    base({ createdAt: t - 21 * D, versions: [V(1, t - 21 * D, [T('Kardeşime: Seni çoktan affettim. Bunu yüzüne söyleyemedim, o yüzden buraya yazıyorum.')])], shares: [{ id: uid(), versionSeq: 1, recipient: 'Deniz', mode: 'copy', deliverAt: t - 2 * D, openAt: t + 5 * D, expiry: null, state: 'active', createdAt: t - 2 * D, code: '482913' }] }),
    base({ createdAt: t - 12 * D, versions: [V(1, t - 12 * D, [T('Korkuyordum ama yine de başvurdum. Sonuç ne olursa olsun bu bana yetiyor.')])], ...(live ? {} : { public: { state: 'published', text: 'Korkuyordum ama yine de başvurdum. Sonuç ne olursa olsun bu bana yetiyor.', at: t - 4 * D, publishedAt: t - 3 * D, versionSeq: 1 } }) }),
    base({ createdAt: t - 5 * D, versions: [V(1, t - 5 * D, [{ id: uid(), type: 'drawing', strokes: demoStrokes(), aspect: 1 }])] }),
    base({ createdAt: t - 3 * D, versions: [V(1, t - 3 * D, [T('Bugün otobüste biri bana yer verdi.')]), V(2, t - 2 * D, [T('Bugün otobüste biri bana yer verdi. Sonra bütün gün iyi hissettim, nedenini bilmeden.')])], reminder: { at: t + 2 * D, state: 'scheduled' } }),
    base({ createdAt: t - 2 * D, state: 'sealed', future: true, sealedUntil: t + 6 * 3600e3, sealedAt: t - 2 * D, sealTz: tz, versions: [V(1, t - 2 * D, [T('Gelecekteki bana: Sınavdan sonra kendine bir kahve ısmarla. Sonucu ne olursa olsun.')])] }),
    base({ createdAt: t - 1 * D, state: 'draft', draft: [T('Sana söylemek istediğim şey şu:')] }),
  ];
  let seq = app.seq;
  list.sort((a, b) => a.createdAt - b.createdAt).forEach(u => { u.pos = spiralPos(seq++); });
  return { list, app: { ...app, seq, camera: null, view: 'board' } };
}
