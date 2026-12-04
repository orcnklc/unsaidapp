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

test('live: a near one shows in its own region and in Yakınımdakiler', () => {
  setLiveMode(true);
  const nid = '00000000-0000-4000-9000-000000000001';
  setRemote([{ id: nid, th: 'degisim', t: 'yakın', remote: true, at: 1, near: true }]);
  let H = { ...defaultApp().human };
  H = fillSlots(H, null).H;
  assert.ok(H.slots.degisim.includes(nid));
  assert.ok(H.slots.yakin.includes(nid));
  // and again on the next fill, nothing moves
  H = fillSlots(H, null).H;
  assert.ok(H.slots.degisim.includes(nid) && H.slots.yakin.includes(nid));
});

test('live: a new one shows even when its corner is full of unread ones, and leads Yeni', () => {
  setLiveMode(true);
  const id = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`;
  setRemote(Array.from({ length: SLOTS }, (_, i) => ({ id: id(i), th: 'umut', t: 'u', remote: true, at: 1000 + i })));
  let H = { ...defaultApp().human };
  H = fillSlots(H, null).H;
  const before = [...H.slots.umut];
  setRemote([{ id: id(500), th: 'umut', t: 'yeni', remote: true, at: 5000 }]);
  const r = fillSlots(H, null);
  assert.ok(r.H.slots.umut.includes(id(500)), 'the new one is in its corner');
  assert.ok(r.H.slots.yeni.includes(id(500)), 'and in Yeni');
  assert.ok(r.arrived.includes(id(500)), 'it arrives with the animation');
  // only the oldest one made room; the rest kept their places
  assert.equal(r.H.slots.umut.filter((x, i) => x === before[i]).length, SLOTS - 1);
  setLiveMode(false);
});
