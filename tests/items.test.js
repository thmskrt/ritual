import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nextItem, setItem, setItems, setTaken, seedLists, splitNames, SUPPLEMENTS, takenOn } from '../js/items.js';
import { habitShot, itemShot, waterState } from '../js/products.js';
import { sanitize } from '../js/store.js';

const T = '2027-01-01';
const list = () => ({ name: 'Supplements', createdAt: '2026-12-01', log: {}, items: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], taken: {} });

test('a list goes one by one and counts once all are taken', () => {
  const h = list();
  assert.equal(nextItem(h, T).id, 'a');
  setItem(h, T, 'a', true);
  assert.equal(nextItem(h, T).id, 'b');
  setItem(h, T, 'c', true);
  assert.equal(nextItem(h, T).id, 'b');
  assert.equal(h.log[T], undefined);
  setItem(h, T, 'b', true);
  assert.equal(nextItem(h, T), null);
  assert.equal(h.log[T], true);
  setItem(h, T, 'a', false);
  assert.equal(h.log[T], undefined);
  assert.equal(nextItem(h, T).id, 'a');
});

test('changing the list settles today and leaves finished days alone', () => {
  const h = list();
  h.log['2026-12-31'] = true;
  setTaken(h, T, ['a', 'b', 'c']);
  setItems(h, [...h.items, { id: 'd', name: 'D' }], T);
  assert.equal(h.log[T], undefined);
  assert.equal(nextItem(h, T).id, 'd');
  setItems(h, h.items.slice(0, 3), T);
  assert.equal(h.log[T], true);
  assert.equal(h.log['2026-12-31'], true);
});

test('an older supplements ritual gets its list once, and keeps a kept day', () => {
  let i = 0;
  const s = sanitize({ habits: [
    { id: 's', name: 'Supplements', createdAt: '2026-12-01', log: { [T]: true } },
    { id: 'l', name: 'Lesen', createdAt: '2026-12-01', log: {} },
  ] });
  assert.equal(seedLists(s, T, () => `i${i++}`), true);
  assert.deepEqual(s.habits[0].items.map((x) => x.name), SUPPLEMENTS);
  assert.equal(takenOn(s.habits[0], T).length, 6);
  assert.equal(s.habits[0].log[T], true);
  assert.equal(s.habits[1].items, undefined);
  delete s.habits[0].items;
  assert.equal(seedLists(sanitize(s), T, () => 'x'), false);
});

test('lists survive a round trip, junk does not', () => {
  const h = { id: 's', createdAt: '2026-12-01', name: 'S', log: {}, items: [{ id: 'a', name: ' A ' }, { id: 'a', name: 'twice' }, { name: '' }, null], taken: { [T]: ['a', 'zz'], bad: ['a'] } };
  const s = sanitize({ habits: [h], lists: true });
  assert.deepEqual(s.habits[0].items, [{ id: 'a', name: 'A' }]);
  assert.deepEqual(s.habits[0].taken, { [T]: ['a'] });
  assert.equal(s.lists, true);
});

test('names can be pasted in one go', () => {
  assert.deepEqual(splitNames('Kreatin, Zink\n Magnesium ;'), ['Kreatin', 'Zink', 'Magnesium']);
});

test('each ritual finds its product', () => {
  const water = { name: 'Wasser', icon: 'drop', goal: { target: 3, step: 0.3, unit: 'L' } };
  assert.equal(habitShot(water), 'water');
  assert.equal(habitShot({ name: 'Proteinziel', goal: { target: 150, step: 30, unit: 'g' } }), 'tub');
  assert.equal(habitShot({ name: 'Training' }), 'dumbbells');
  assert.equal(habitShot({ name: 'Miswak' }), 'miswak');
  assert.equal(habitShot({ name: 'Minoxidil' }), 'dropper');
  assert.equal(habitShot({ name: 'Lesen' }), null);
  assert.deepEqual(SUPPLEMENTS.map(itemShot), ['tub', 'pills', 'pills', 'pills', 'pills', 'tub']);
});

test('the bottle empties, is replaced, and stays empty at the target', () => {
  const h = { goal: { target: 3, step: 0.3, unit: 'L' } };
  assert.deepEqual(waterState(h, 0), { bottle: 1, bottles: 2, level: 1, glasses: 0 });
  const a = waterState(h, 0.6);
  assert.equal(a.glasses, 2);
  assert.ok(Math.abs(a.level - 0.6) < 1e-9);
  assert.deepEqual(waterState(h, 1.5), { bottle: 2, bottles: 2, level: 1, glasses: 5 });
  assert.deepEqual(waterState(h, 3), { bottle: 2, bottles: 2, level: 0, glasses: 10 });
  const ml = { goal: { target: 2000, step: 250, unit: 'ml' } };
  assert.equal(waterState(ml, 250).glasses, 1);
  assert.equal(waterState(ml, 2000).bottle, 2);
});
