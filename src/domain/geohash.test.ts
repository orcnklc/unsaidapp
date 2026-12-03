import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geohash } from './geohash.ts';

test('şehir boyutunda kod: İstanbul, Ankara, aynı şehirde iki nokta aynı kod', () => {
  assert.equal(geohash(41.0082, 28.9784), 'sxk9');
  assert.equal(geohash(39.9334, 32.8597).length, 4);
  assert.notEqual(geohash(39.9334, 32.8597), geohash(41.0082, 28.9784));
  assert.equal(geohash(41.0082, 28.9784), geohash(41.02, 28.99));
  assert.match(geohash(-33.86, 151.2), /^[0-9b-hjkmnp-z]{4}$/);
});
