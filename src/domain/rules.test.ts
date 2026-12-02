// Run: npm test   (Node's built-in test runner, no extra tooling)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, newUnsaid, keep, seal, open, addVersion, remind, addNote, textOf, canSeeContent, needsSupport, RuleError } from './rules.ts';

const T = 1_800_000_000_000;
const draft = () => newUnsaid(T, [{ id: 'b1', type: 'text', text: 'Babama hiç söylemedim.' }]);

test('keeping freezes the original as version 1', () => {
  const u = keep(draft(), T);
  assert.equal(u.state, 'kept');
  assert.equal(u.versions.length, 1);
  assert.equal(textOf(u), 'Babama hiç söylemedim.');
});

test('an empty Unsaid cannot be kept', () => {
  assert.throws(() => keep(newUnsaid(T, [{ id: 'x', type: 'text', text: '  ' }]), T), RuleError);
});

test('editing appends a version and never changes the original', () => {
  const u = addVersion(keep(draft(), T), [{ id: 'b2', type: 'text', text: 'Yeni hali.' }], T + 1);
  assert.equal(u.versions.length, 2);
  assert.equal(u.versions[0].blocks[0].text, 'Babama hiç söylemedim.');
});

test('a seal hides content and cannot be edited', () => {
  const u = seal(keep(draft(), T), T + 7 * DAY, T);
  assert.equal(canSeeContent(u), false);
  assert.throws(() => addVersion(u, [{ id: 'z', type: 'text', text: 'x' }], T + 1), RuleError);
  assert.throws(() => addNote(u, 'not', T + 1), RuleError);
});

test('a seal never opens early', () => {
  const u = seal(keep(draft(), T), T + 7 * DAY, T);
  assert.throws(() => open(u, T + 6 * DAY), RuleError);
  assert.equal(open(u, T + 7 * DAY).state, 'kept');
});

test('a seal only moves forward and never into the past', () => {
  const u = seal(keep(draft(), T), T + 7 * DAY, T);
  assert.throws(() => seal(u, T + 3 * DAY, T + 1), RuleError);
  assert.throws(() => seal(keep(draft(), T), T - 1, T), RuleError);
  assert.equal(seal(u, T + 30 * DAY, T + 1).sealedUntil, T + 30 * DAY);
});

test('a draft can be sealed directly', () => {
  assert.equal(seal(draft(), T + DAY, T).state, 'sealed');
});

test('reminders cannot be in the past', () => {
  assert.throws(() => remind(keep(draft(), T), T - 1, T), RuleError);
  assert.equal(remind(keep(draft(), T), T + DAY, T).reminderAt, T + DAY);
});

test('support note is triggered by heavy words only', () => {
  assert.equal(needsSupport('Bazen yaşamak istemiyorum.'), true);
  assert.equal(needsSupport('Bugün iyi hissettim.'), false);
});
