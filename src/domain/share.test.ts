import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from './rules.ts';
import * as s from './share.ts';
import type { Block } from './types.ts';

const D = 864e5;
const T = (text: string): Block => ({ id: r.uid(), type: 'text', text });
const kept = (now: number) => r.keep({ id: 'u1', state: 'draft', draft: [T('merhaba')], versions: [], reflections: [], shares: [], reminder: null, public: null, hue: 0, createdAt: now, updatedAt: now, pos: { x: 0, y: 0 } }, now);

test('Birine gönder: şimdi ulaşır, açılış bekletilebilir, süre açılıştan sayılır', () => {
  const now = 100 * D, u = kept(now);
  const f = { ...s.newShareForm(u, now), recipient: '  Deniz ', open: '7d' as const, expiry: '30d' as const };
  assert.equal(s.whenLine(f, now).startsWith('Şimdi ulaşır · '), true);
  const g = r.addGrant(u, s.grantFromForm(f, now), now).g;
  assert.equal(g.recipient, 'Deniz');
  assert.equal(g.mode, 'copy');
  assert.equal(r.grantState(g, now), 'scheduled');
  assert.equal(r.grantState(g, now + 7 * D), 'available');
  assert.equal(g.expiry, now + 37 * D);
  assert.equal(r.grantState(g, now + 37 * D), 'expired');
  assert.match(s.inviteText(g), /sonrasında açabilirsin/);
  assert.match(g.code, /^\d{6}$/);
});

test('Sürpriz: o güne kadar yolda, ulaşınca hemen açılır, hep Unsaid haber verir', () => {
  const now = 100 * D, u = kept(now);
  const f = { ...s.newShareForm(u, now), when: 'later' as const, deliver: '1d' as const };
  const g = r.addGrant(u, s.grantFromForm(f, now), now).g;
  assert.equal(g.mode, 'notify');
  assert.equal(r.grantState(g, now), 'queued');
  assert.equal(r.grantState(g, now + D), 'available');
  assert.equal(s.inviteText(g), 'Sana bir şey bıraktım. (Unsaid demo daveti, gerçek bağlantı yok)');
});

test('adsız alıcı olur; geçmiş tarih seçilemez; iptal edilen açılamaz', () => {
  const now = 100 * D, u = kept(now);
  assert.equal(s.shareError({ ...s.newShareForm(u, now), open: 'custom', custom: now - 1 }, now), 'Geçmiş bir tarih seçilemez.');
  assert.equal(s.shareError({ ...s.newShareForm(u, now), when: 'later', deliver: 'custom', dcustom: now - 1 }, now), 'Geçmiş bir tarih seçilemez.');
  const { u: u2, g } = r.addGrant(u, s.grantFromForm(s.newShareForm(u, now), now), now);
  assert.equal(g.recipient, '');
  const u3 = r.revokeGrant(u2, g.id, now + 5);
  assert.equal(r.grantState(u3.shares[0], now + 10), 'revoked');
  assert.equal(u3.shares[0].revokedAt, now + 5);
});
