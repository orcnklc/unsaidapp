import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from './rules.ts';
import * as h from './human.ts';

test('Gökyüzü: her bölgede 14 yer dolar, okunan yerini sıradakine bırakır', () => {
  const app = r.defaultApp();
  const a = h.fillSlots(app.human, null).H;
  for (const [th] of h.REGIONS) assert.equal(a.slots[th].filter(Boolean).length, h.SLOTS);
  const first = a.slots.ozlem[0]!;
  const b = h.fillSlots({ ...a, seen: [first] }, null);
  assert.notEqual(b.H.slots.ozlem[0], first);
  assert.ok(b.arrived.includes(b.H.slots.ozlem[0]!));
  // okunmakta olan yerinde kalır
  assert.equal(h.fillSlots({ ...a, seen: [first] }, first).H.slots.ozlem[0], first);
});

test('ilk girişte 4 yeni gelir; bir dakikadan sonra 2–3 daha', () => {
  const app = r.defaultApp();
  const e1 = h.humanEnter(app.human, 1000 * r.DAY);
  assert.equal(e1.H.newIds.length, 4);
  assert.ok(e1.fresh);
  const e2 = h.humanEnter(e1.H, 1000 * r.DAY + 30e3);
  assert.equal(e2.H.newIds.length, 4);
  const e3 = h.humanEnter(e1.H, 1000 * r.DAY + 120e3);
  assert.ok(e3.H.newIds.length >= 6 && e3.H.newIds.length <= 7);
});

test('ışıklar yazara saat başı toplu (en az 20 dk sonra), notlar kontrolden sonra, sayı olmadan gelir', () => {
  const now = 500 * r.DAY + 3600e3 * 10 + 50 * 60e3; // 10:50
  assert.equal(new Date(h.lightsAt(now)).getMinutes(), 0);
  assert.ok(h.lightsAt(now) - now >= 20 * 60e3 && h.lightsAt(now) - now <= 80 * 60e3);
  const k = r.keep(r.withDraft(r.newUnsaid(r.defaultApp(), now).u, [{ id: 'b', type: 'text', text: 'x' }], now), now);
  const pub = { ...r.setPublicState(r.publish(k, 'x', now), 'published', now), demo: true };
  assert.equal(h.receivedLights(pub, now + 1000).length, 0);
  assert.deepEqual(h.receivedLights(pub, now + h.NOTE_DELAY), ['bendede']);
  const ls = h.receivedLights(pub, h.lightsAt(now));
  assert.ok(ls.filter(x => x !== 'bendede').length >= 1);
  assert.ok(ls.every(x => x in h.LIGHT_LABEL));
});

test('geçmiş bir ayın gökyüzü hep aynı', () => {
  assert.deepEqual(h.pastPick('2026-5'), h.pastPick('2026-5'));
  assert.notDeepEqual(h.pastPick('2026-5'), h.pastPick('2026-6'));
});
