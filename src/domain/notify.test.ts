import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from './rules.ts';
import { planNotifications } from './notify.ts';

const D = r.DAY;
const make = (now: number) => r.withDraft(r.newUnsaid(r.defaultApp(), now).u, [{ id: 'b', type: 'text', text: 'x' }], now);

test('bildirim planı: mühür açılışı ve hatırlatmalar; aynı anda olanlar tek bildirim', () => {
  const now = 100 * D;
  const sealedWithRem = r.seal(make(now), now + 7 * D, now, { remind: true });
  const remOnly = r.remind(make(now), now + D, now);
  const past = { ...r.remind(make(now), now + D, now), reminder: { at: now - 1, state: 'scheduled' as const } };
  const cancelled = r.cancelReminder(r.remind(make(now), now + 2 * D, now), now);
  const p = planNotifications([sealedWithRem, remOnly, past, cancelled], now);
  assert.deepEqual(p.map(x => [x.kind, x.at]), [['remind', now + D], ['ready', now + 7 * D]]);
});

test('açılmış mühür için bildirim kalmaz', () => {
  const now = 10 * D;
  const s = r.seal(make(now), now + D, now, { remind: true });
  assert.equal(planNotifications([r.crack(s, now + D)], now + D).length, 0);
});
