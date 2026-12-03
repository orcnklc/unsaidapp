import test from 'node:test';
import assert from 'node:assert';
import { fillSlots, setLiveMode, setRemote, SLOTS } from './human.ts';
import { defaultApp } from './rules.ts';

test('live: read ones stay until unread ones need the place', () => {
  setLiveMode(true);
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  setRemote([1, 2, 3].map(n => ({ id: id(n), th: 'aile', t: 'x' + n, remote: true, at: n })));
  let H = { ...defaultApp().human };
  H = fillSlots(H, null).H;
  assert.deepEqual(H.slots.aile.filter(Boolean).length, 3);
  H = { ...H, seen: [id(1), id(2), id(3)] };
  H = fillSlots(H, null).H;
  assert.equal(H.slots.aile.filter(Boolean).length, 3, 'read ones stay');
  // fill the corner with read ones, then a new unread one arrives
  setRemote(Array.from({ length: SLOTS }, (_, i) => ({ id: id(10 + i), th: 'aile', t: 'y', remote: true, at: 10 + i })));
  H = { ...H, seen: [...H.seen, ...Array.from({ length: SLOTS }, (_, i) => id(10 + i))] };
  H = fillSlots(H, null).H;
  assert.equal(H.slots.aile.filter(Boolean).length, SLOTS);
  setRemote([{ id: id(99), th: 'aile', t: 'new', remote: true, at: 99 }]);
  const r = fillSlots(H, null);
  assert.ok(r.H.slots.aile.includes(id(99)), 'unread one takes a read one\'s place');
  assert.equal(r.H.slots.aile.filter(Boolean).length, SLOTS);
  setLiveMode(false);
});
