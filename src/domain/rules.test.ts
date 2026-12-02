import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Block } from './types.ts';
import * as r from './rules.ts';

const T = (text: string): Block => ({ id: r.uid(), type: 'text', text });
const D = r.DAY;
const fresh = (now = 1_000_000, text = 'Babama hiç söylemedim.') => {
  const { u, app } = r.newUnsaid(r.defaultApp(), now);
  return { u: r.withDraft(u, [T(text)], now), app };
};

test('yeni Unsaid taslak olarak başlar, spiralde sıradaki yeri alır', () => {
  const a0 = r.defaultApp();
  const one = r.newUnsaid(a0, 1);
  const two = r.newUnsaid(one.app, 2);
  assert.equal(one.u.state, 'draft');
  assert.deepEqual(one.u.pos, r.spiralPos(0));
  assert.deepEqual(two.u.pos, r.spiralPos(1));
  assert.equal(two.app.seq, 2);
  assert.ok(one.u.hue >= 0 && one.u.hue < r.HUE_COUNT);
});

test('Gizli tut orijinali 1. sürüm olarak dondurur; boş saklanamaz', () => {
  const { u } = fresh();
  const k = r.keep(u, 2);
  assert.equal(k.state, 'kept');
  assert.equal(k.versions[0].seq, 1);
  assert.equal(r.textOf(k), 'Babama hiç söylemedim.');
  assert.equal(k.draft, null);
  const empty = r.withDraft(r.newUnsaid(r.defaultApp(), 1).u, [T('   ')], 1);
  assert.throws(() => r.keep(empty, 2), r.RuleError);
});

test('düzenleme orijinali değiştirmez, yeni sürüm ekler; değişiklik yoksa sürüm yok', () => {
  const k = r.keep(fresh().u, 2);
  const same = r.addVersion(k, [T('Babama hiç söylemedim.')], 3);
  assert.equal(same.versions.length, 1);
  const v2 = r.addVersion(k, [T('Babama hiç söylemedim. Şimdi söylüyorum.')], 4);
  assert.equal(v2.versions.length, 2);
  assert.equal(v2.versions[1].seq, 2);
  assert.equal(r.textOfBlocks(v2.versions[0].blocks), 'Babama hiç söylemedim.');
});

test('mühür: geçmişe kurulamaz, mühürlüyken yalnızca ileri alınır, içerik ve düzenleme kapalı', () => {
  const now = 10 * D;
  const { u } = fresh(now);
  assert.throws(() => r.seal(u, now - 1, now), r.RuleError);
  const s = r.seal(u, now + 7 * D, now, { remind: true });
  assert.equal(s.state, 'sealed');
  assert.equal(s.sealedAt, now);
  assert.equal(s.reminder?.at, now + 7 * D);
  assert.equal(r.canSeeContent(s), false);
  assert.throws(() => r.addVersion(s, [T('x')], now + 1), r.RuleError);
  assert.throws(() => r.seal(s, now + 3 * D, now + 1), r.RuleError);
  const later = r.seal(s, now + 30 * D, now + 1);
  assert.equal(later.sealedUntil, now + 30 * D);
  assert.equal(later.sealedAt, now, 'uzatınca mühürlenme anı değişmez');
});

test('mühür zamanı gelmeden açılmaz; açılınca bekleyen hatırlatma kalkar', () => {
  const now = 10 * D;
  const s = r.seal(fresh(now).u, now + D, now, { remind: true });
  assert.equal(r.sealReady(s, now + D - 1), false);
  assert.throws(() => r.crack(s, now + D - 1), r.RuleError);
  const o = r.crack(s, now + D);
  assert.equal(o.state, 'kept');
  assert.equal(o.openedAt, now + D);
  assert.equal(o.reminder?.state, 'cancelled');
});

test('hatırlatma geçmişe kurulamaz, zamanı gelince "fired" olur', () => {
  const now = 5 * D;
  const { u } = fresh(now);
  assert.throws(() => r.remind(u, now, now), r.RuleError);
  const m = r.remind(u, now + D, now);
  assert.equal(m.state, 'kept');
  assert.equal(r.dueReminders([m], now + D - 1).length, 0);
  assert.equal(r.dueReminders([m], now + D)[0].reminder?.state, 'fired');
});

test('not, okuduğun sürüme bağlanır; mühürlüyken eklenemez', () => {
  const k = r.addVersion(r.keep(fresh().u, 2), [T('ikinci')], 3);
  const n = r.addReflection(k, ' Şimdi daha iyi anlıyorum. ', 4);
  assert.equal(n.reflections[0].versionSeq, 2);
  assert.equal(n.reflections[0].text, 'Şimdi daha iyi anlıyorum.');
  assert.throws(() => r.addReflection(r.seal(k, 10 * D, 5), 'x', 6), r.RuleError);
});

test('gökyüzüne bırakılan metinden iletişim bilgileri gizlenir', () => {
  const p = r.publish(fresh(1, 'Bana yaz: ali@ornek.com veya 0532 123 45 67, @ali').u, 'Bana yaz: ali@ornek.com veya 0532 123 45 67, @ali', 2);
  assert.equal(p.public?.state, 'pending');
  assert.ok(!p.public!.text.includes('ali@ornek.com'));
  assert.ok(!p.public!.text.includes('0532'));
  assert.ok(!p.public!.text.includes('@ali'));
});

test('gönderim durumu: yolda → ulaştı kilitli → açılabilir → süresi doldu; iptal', () => {
  const k = r.keep(fresh().u, 0);
  const { u, g } = r.addGrant(k, { versionSeq: 1, recipient: ' Kızım ', mode: 'notify', deliverAt: 10, openAt: 20, expiry: 30 }, 0);
  assert.equal(g.recipient, 'Kızım');
  assert.equal(r.grantState(g, 5), 'queued');
  assert.equal(r.grantState(g, 15), 'scheduled');
  assert.equal(r.grantState(g, 25), 'available');
  assert.equal(r.grantState(g, 30), 'expired');
  assert.equal(r.activeGrants(u, 25).length, 1);
  const rv = r.revokeGrant(u, g.id, 26);
  assert.equal(r.grantState(rv.shares[0], 26), 'revoked');
});

test('Bende de: kendisine de gösterilecekse kısa notu hazırlanır', () => {
  const { u } = fresh(1, 'Ben de oradaydım. bana@yaz.com');
  const k = r.keep({ ...u, echoOf: 'h12', showTo: true }, 2);
  assert.equal(k.note?.to, 'h12');
  assert.ok(k.note!.text.includes('[gizlendi]'));
});

test('zor an notu ve günün sorusu', () => {
  assert.ok(r.needsSupport('Bazen yaşamak istemiyorum.'));
  assert.ok(!r.needsSupport('Bugün güzel bir gün.'));
  assert.equal(r.todayPrompt(0), r.PROMPTS[0]);
  assert.equal(r.todayPrompt(D * 15), r.PROMPTS[1]);
});

test('eski kayıtlar kaybolmadan yeni yapıya taşınır', () => {
  const old = { id: 'x1', createdAt: 5, updatedAt: 6, state: 'kept', draft: null, versions: [{ seq: 1, createdAt: 5, blocks: [{ id: 'b', type: 'text', text: 'eski' }] }], sealedUntil: null, reminderAt: 99, notes: [{ id: 'n', createdAt: 7, text: 'not' }], hue: 2 };
  const u = r.upgradeUnsaid(old, 3);
  assert.equal(r.textOf(u), 'eski');
  assert.equal(u.reflections[0].text, 'not');
  assert.equal(u.reflections[0].versionSeq, 1);
  assert.deepEqual(u.reminder, { at: 99, state: 'scheduled' });
  assert.deepEqual(u.pos, r.spiralPos(3));
  assert.equal(u.hue, 2);
  assert.ok(!('notes' in u) && !('reminderAt' in u));
  assert.ok(u.versions[0].id);
  const app = r.upgradeApp({ seq: 4, settings: { sound: false } });
  assert.equal(app.seq, 4);
  assert.equal(app.settings.sound, false);
  assert.equal(app.settings.lock, false);
});

test('yüklerken çizimin çizgileri ve fotoğrafın oranı korunur', () => {
  const stored = { id: 'd1', state: 'kept', createdAt: 1, updatedAt: 1, draft: null, reflections: [], shares: [], reminder: null, public: null, hue: 1, pos: { x: 0, y: 0 },
    versions: [{ id: 'v', seq: 1, createdAt: 1, blocks: [{ id: 'b1', type: 'drawing', strokes: [{ c: 'ink', w: 0.01, p: [[0.1, 0.1], [0.2, 0.2]] }], aspect: 0.8 }, { id: 'b2', type: 'photo', assetId: 'a.jpg', aspect: 2 }] }] };
  const u = r.upgradeUnsaid(stored, 0);
  assert.equal(u.versions[0].blocks[0].strokes?.length, 1);
  assert.equal(u.versions[0].blocks[0].aspect, 0.8);
  assert.equal(u.versions[0].blocks[1].aspect, 2);
  assert.ok(r.nonEmpty(u.versions[0].blocks[0]));
});
