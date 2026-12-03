// Thousands of random sequences of everything a person can do to an Unsaid. Whatever the order, the rules
// below must always hold. Refusals (RuleError) are fine; any other error, or a broken rule, is a bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from './rules.ts';
import * as s from './share.ts';
import type { Block, Unsaid } from './types.ts';

const D = r.DAY, H = 3600e3;
const T = (text: string): Block => ({ id: r.uid(), type: 'text', text });
const TEXTS = ['', '  ', 'merhaba', 'ara beni 0555 123 45 67', 'a@b.co yaz', 'uzun bir cümle burada', 'yeni sürüm'];

function rng(seed: number) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }

function check(u: Unsaid, original: string | null, now: number, prevUpdated: number) {
  assert.ok(['draft', 'kept', 'sealed'].includes(u.state));
  assert.ok(u.updatedAt >= prevUpdated, 'updatedAt never goes back');
  if (u.state === 'draft') {
    assert.equal(u.versions.length, 0); assert.ok(Array.isArray(u.draft));
  } else {
    assert.ok(u.versions.length >= 1, 'kept/sealed has a version'); assert.equal(u.draft, null);
    u.versions.forEach((v, i) => { assert.equal(v.seq, i + 1, 'versions are 1..n'); assert.ok(!r.blocksEmpty(v.blocks), 'no empty version'); });
    if (original !== null) assert.equal(JSON.stringify(u.versions[0].blocks), original, 'the original never changes');
  }
  if (u.state === 'sealed') {
    assert.ok(typeof u.sealedUntil === 'number' && typeof u.sealedAt === 'number');
    // a reminder never calls you back to something you cannot open
    if (u.reminder?.state === 'scheduled') assert.ok(u.reminder.at >= u.sealedUntil!, 'no reminder before the seal opens');
  } else assert.ok(!u.sealedUntil, 'only a sealed one has an opening time');
  if (u.public) {
    assert.ok(u.public.versionSeq >= 1 && u.public.versionSeq <= u.versions.length);
    assert.ok(u.public.text.trim().length > 0);
    assert.equal(r.redact(u.public.text), u.public.text, 'nothing personal goes to the sky');
    if (u.public.state === 'published') assert.ok(u.public.publishedAt);
  }
  for (const g of u.shares) {
    assert.ok(g.versionSeq >= 1 && g.versionSeq <= u.versions.length, 'a sending points at a real version');
    assert.match(g.code, /^\d{6}$/);
    if (g.state === 'revoked') assert.ok(g.revokedAt);
    assert.ok(g.openAt >= r.deliverAt(g), 'it cannot open before it arrives');
  }
  for (const x of u.reflections) assert.ok(x.text.trim() && x.versionSeq >= 1 && x.versionSeq <= Math.max(1, u.versions.length));
  // what the screens show must agree with the state
  if (r.isSealed(u)) { assert.equal(r.entryLabel(u), 'Mühürlü Unsaid'); assert.equal(r.canEdit(u), false); }
  void now;
}

test('rastgele 4000 işlem dizisi: kurallar hiç bozulmuyor', () => {
  for (let seed = 1; seed <= 4000; seed++) {
    const rand = rng(seed); const pick = <X,>(a: X[]) => a[Math.floor(rand() * a.length)];
    let now = 1000 * D + Math.floor(rand() * D);
    let app = r.defaultApp();
    const made = r.newUnsaid(app, now); app = made.app;
    let u = r.withDraft(made.u, rand() < 0.15 ? [] : [T(pick(TEXTS.slice(2)))], now);
    let original: string | null = null;
    for (let step = 0; step < 25; step++) {
      const before = u.updatedAt;
      now += Math.floor(rand() * 3 * D);
      const op = Math.floor(rand() * 13);
      try {
        switch (op) {
          case 0: u = r.keep(u, now); break;
          case 1: u = r.addVersion(u, [T(pick(TEXTS))], now); break;
          case 2: u = r.seal(u, now + Math.floor((rand() * 40 - 3) * D), now, { remind: rand() < 0.5 }); break;
          case 3: u = r.crack(u, now); break;
          case 4: u = r.remind(u, now + Math.floor((rand() * 40 - 2) * D), now); break;
          case 5: u = r.cancelReminder(u, now); break;
          case 6: u = r.publish(u, r.textOf(u), now); break;
          case 7: u = r.setPublicState(u, pick(['published', 'rejected', 'withdrawn'] as const), now); break;
          case 8: if (u.state !== 'draft' && !r.isSealed(u)) { const f = { ...s.newShareForm(u, now), when: pick(['now', 'later'] as const), open: pick(['now', '1d', '7d'] as const) }; if (!s.shareError(f, now)) u = r.addGrant(u, s.grantFromForm(f, now), now).u; } break;
          case 9: if (u.shares.length) u = r.revokeGrant(u, pick(u.shares).id, now); break;
          case 10: u = r.addReflection(u, pick(TEXTS), now); break;
          case 11: if (u.reflections.length) u = r.removeReflection(u, pick(u.reflections).id, now); break;
          case 12: { const d = r.duplicate(u, app, now); app = d.app; assert.equal(d.u.state, 'draft'); assert.equal(d.u.shares.length + d.u.reflections.length, 0); assert.equal(d.u.public, null); } break;
        }
      } catch (e) {
        if (!(e instanceof r.RuleError)) throw new Error(`seed ${seed} step ${step} op ${op}: ${(e as Error).message}`);
      }
      if (original === null && u.state !== 'draft') original = JSON.stringify(u.versions[0].blocks);
      try { check(u, original, now, before); } catch (e) { throw new Error(`seed ${seed} step ${step} op ${op}: ${(e as Error).message}`); }
    }
  }
});

test('mühürlüyken düzenlenemez, not eklenemez, gökyüzüne bırakılamaz; açılınca hepsi döner', () => {
  const now = 2000 * D;
  const u = r.seal(r.keep(r.withDraft(r.newUnsaid(r.defaultApp(), now).u, [T('x')], now), now), now + 5 * D, now);
  assert.throws(() => r.addVersion(u, [T('y')], now), r.RuleError);
  assert.throws(() => r.addReflection(u, 'not', now), r.RuleError);
  assert.throws(() => r.publish(u, 'x', now), r.RuleError);
  assert.throws(() => r.crack(u, now + 4 * D), r.RuleError);
  const o = r.crack(u, now + 5 * D);
  assert.equal(o.state, 'kept'); assert.ok(o.openedAt);
  assert.equal(r.addVersion(o, [T('y')], now + 6 * D).versions.length, 2);
});

test('mühürlerken önceki hatırlatma ya açılışa taşınır ya kalkar', () => {
  const now = 2000 * D;
  const k = r.remind(r.keep(r.withDraft(r.newUnsaid(r.defaultApp(), now).u, [T('x')], now), now), now + 3 * D, now);
  assert.equal(r.seal(k, now + 30 * D, now, { remind: false }).reminder?.state, 'cancelled');
  assert.equal(r.seal(k, now + 30 * D, now, { remind: true }).reminder?.at, now + 30 * D);
  // a reminder after the opening is left alone
  const later = r.remind(k, now + 60 * D, now);
  assert.equal(r.seal(later, now + 30 * D, now, { remind: false }).reminder?.at, now + 60 * D);
  // extending moves the reminder with it, or drops the old one
  const sealed = r.seal(k, now + 10 * D, now, { remind: true });
  assert.equal(r.seal(sealed, now + 20 * D, now + H, { remind: true }).reminder?.at, now + 20 * D);
  assert.equal(r.seal(sealed, now + 20 * D, now + H, { remind: false }).reminder?.state, 'cancelled');
  assert.throws(() => r.remind(sealed, now + 2 * D, now), r.RuleError);
  assert.equal(r.remind(sealed, now + 10 * D, now).reminder?.at, now + 10 * D);
});
