import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fromLegacy, sanitize } from '../js/store.js';
import { habitStreak } from '../js/streak.js';

test('data from the first Ritual version is carried over', () => {
  const old = {
    habits: [
      { id: 'b', name: 'Lesen', icon: 'book', order: 2, created: '2026-11-01', done: { '2026-12-11': 1, '2026-12-12': 1, '2026-12-13': 1 } },
      { id: 'a', name: 'Gym', icon: 'lift', order: 1, created: '2026-10-20', done: { '2026-12-12': 1, nonsense: 1 } },
    ],
  };
  const s = fromLegacy(old, { haptics: false, since: '2026-10-01' });
  assert.equal(s.onboarded, true);
  assert.deepEqual(s.habits.map((h) => h.name), ['Gym', 'Lesen']);
  assert.equal(s.habits[1].createdAt, '2026-11-01');
  assert.deepEqual(Object.keys(s.habits[0].log), ['2026-12-12']);
  assert.equal(habitStreak(s.habits[1], '2026-12-13').count, 3);
  assert.equal(s.profile.since, '2026-10-01');
  assert.equal(s.settings.haptics, false);
  assert.equal(s.settings.sound, true);
});

test('empty or foreign legacy data is ignored', () => {
  assert.equal(fromLegacy(null), null);
  assert.equal(fromLegacy({ habits: [] }), null);
  assert.equal(fromLegacy({ foo: 1 }), null);
});

test('sanitize rejects files that are not Ritual data', () => {
  assert.throws(() => sanitize({ hello: 'world' }));
  const s = sanitize({ habits: [{ name: 'x', createdAt: '2026-12-01', log: { '2026-12-02': true, bad: true } }] });
  assert.deepEqual(Object.keys(s.habits[0].log), ['2026-12-02']);
});

test('symbols and daily amounts survive a round trip, junk does not', () => {
  const s = sanitize({
    habits: [
      { id: 'w', name: 'Wasser', createdAt: '2026-12-01', icon: 'drop', goal: { target: 2, step: 0.3, unit: 'L' }, amount: { '2026-12-13': 2.1, '2026-12-14': 0.6, bad: 3, '2026-12-12': -1 }, log: { '2026-12-13': true } },
      { id: 'x', name: 'Lesen', createdAt: '2026-12-01', icon: '<script>', goal: { target: 0, step: 1 }, log: {} },
    ],
  });
  assert.equal(s.habits[0].icon, 'drop');
  assert.deepEqual(s.habits[0].goal, { target: 2, step: 0.3, unit: 'L' });
  assert.deepEqual(s.habits[0].amount, { '2026-12-13': 2.1, '2026-12-14': 0.6 });
  assert.equal(s.habits[1].icon, undefined);
  assert.equal(s.habits[1].goal, undefined);
  assert.equal(s.habits[1].amount, undefined);
});
