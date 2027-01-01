import { test } from 'node:test';
import assert from 'node:assert/strict';

import { doseText, nextItem, setItem, setItems, setTaken, seedLists, splitNames, SUPPLEMENTS, takenOn } from '../js/items.js';
import { bottles, standIn } from '../js/products.js';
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

test('each task finds what stands for it', () => {
  assert.equal(standIn({ name: 'Training' }), 'dumbbells');
  assert.equal(standIn({ name: 'Miswak' }), 'miswak');
  assert.equal(standIn({ name: 'Minoxidil' }), 'search');
  assert.equal(standIn({ name: 'Proteinziel', food: true }), 'search');
  assert.equal(standIn({ name: 'Wasser trinken', icon: 'drop' }), 'search');
  assert.equal(standIn({ name: 'Lesen' }), 'symbol');
  assert.equal(standIn({ name: 'Irgendwas' }), 'symbol');
});

test('doses read naturally', () => {
  assert.equal(doseText({ n: 2000, unit: 'I.E.' }), '2000 I.E.');
  assert.equal(doseText({ n: 1, unit: 'Kapsel' }), '1 Kapsel');
  assert.equal(doseText({ n: 2, unit: 'Kapsel' }), '2 Kapseln');
  assert.equal(doseText({ n: 0.5, unit: 'ml' }), '0,5 ml');
  assert.equal(doseText(undefined), '');
});

test('a bottle per 1.5 litres of water', () => {
  assert.equal(bottles({ name: 'Wasser', goal: { target: 3, unit: 'L' } }), 2);
  assert.equal(bottles({ name: 'Wasser', goal: { target: 2000, unit: 'ml' } }), 2);
  assert.equal(bottles({ name: 'Lesen', goal: { target: 20, unit: 'Seiten' } }), 1);
});
