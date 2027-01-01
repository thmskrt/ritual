import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BUILT_IN, asOwn, eat, fromOFF, kcalOf, kcalOn, proteinOf, rank, searchIn, starters, uneat } from '../js/foods.js';
import { migrate } from '../js/migrate.js';
import { sanitize } from '../js/store.js';

const D = '2027-01-01';
const food = { id: 'f', name: 'Skyr', kcal: 63, protein: 11, base: 100, unit: 'g', portion: 250 };

test('the built-in table is complete and plausible', () => {
  assert.ok(BUILT_IN.length > 100);
  for (const f of BUILT_IN) {
    assert.ok(f.kcal >= 0 && f.kcal <= 900 && f.protein >= 0 && f.protein <= 90 && f.portion > 0 && f.label, f.name);
    assert.ok(f.protein * 4 <= f.kcal + 6, `${f.name}: more protein than energy`);
  }
  assert.equal(new Set(BUILT_IN.map((f) => f.name)).size, BUILT_IN.length);
});

test('a portion is worked out from the values per 100 g', () => {
  assert.equal(proteinOf(food), 27.5);
  assert.equal(kcalOf(food), 158);
  assert.equal(proteinOf({ ...food, base: 1, protein: 20 }, 2), 40);
});

test('eating adds up, closes the day, and can be taken back', () => {
  const h = { goal: { target: 50, step: 25, unit: 'g' }, food: true, log: {}, amount: { [D]: 10 } };
  eat(h, D, food, 250, { id: 'a', at: '08:00' });
  eat(h, D, food, 250, { id: 'b', at: '12:00' });
  assert.equal(h.amount[D], 65);
  assert.equal(h.log[D], true);
  assert.equal(kcalOn(h, D), 316);
  uneat(h, D, 'a');
  assert.equal(h.amount[D], 37.5);
  assert.equal(h.log[D], undefined);
  assert.equal(uneat(h, D, 'a'), null);
  uneat(h, D, 'b');
  assert.equal(h.amount[D], 10);
  assert.deepEqual(h.eaten, {});
});

test('search finds words in any order and ignores umlauts', () => {
  assert.equal(searchIn(BUILT_IN, 'skyr')[0].name, 'Skyr');
  assert.equal(searchIn(BUILT_IN, 'hahnchen')[0].name.startsWith('Hähnchen'), true);
  assert.equal(searchIn(BUILT_IN, 'nudeln')[0].name, 'Nudeln, gekocht');
  assert.deepEqual(searchIn(BUILT_IN, 'xyz'), []);
  assert.deepEqual(searchIn(BUILT_IN, ''), []);
});

test('products from the database are read, useless ones dropped', () => {
  const f = fromOFF({ code: '1', product_name: 'SKYR', brands: ['xx:k-classic'], serving_size: '1 Becher (150 g)', quantity: '500 g', nutriments: { 'energy-kcal_100g': 64.2, proteins_100g: 11 } });
  assert.deepEqual([f.name, f.brand, f.kcal, f.protein, f.portion, f.unit, f.pack], ['SKYR', 'K Classic', 64, 11, 150, 'g', 500]);
  const drink = fromOFF({ code: '2', product_name: 'Shake', quantity: '0,33 l', nutriments: { 'energy-kj_100g': 230, proteins_100g: 9 } });
  assert.deepEqual([drink.portion, drink.unit, drink.label, drink.kcal], [330, 'ml', '1 Packung', 55]);
  assert.equal(fromOFF({ code: '3', product_name: 'x', nutriments: {} }), null);
  assert.equal(fromOFF({ code: '4', nutriments: { 'energy-kcal_100g': 1, proteins_100g: 1 } }), null);
});

test('ranking prefers known products and drops doubles', () => {
  const list = [{ name: 'Skyr', brand: 'A', seen: 0 }, { name: 'Skyr', brand: 'B', seen: 30 }, { name: 'Skyr', brand: 'A', seen: 0 }];
  assert.deepEqual(rank(list, 'skyr').map((f) => f.brand), ['B', 'A']);
});

test('older data: training becomes weekly, protein counts food, logs stay', () => {
  const old = sanitize({
    onboarded: true,
    lists: true,
    habits: [
      { id: 't', name: 'Training', createdAt: '2026-12-01', log: { '2026-12-30': true } },
      { id: 'p', name: 'Proteinziel', createdAt: '2026-12-01', log: { '2026-12-30': true }, goal: { target: 160, step: 30, unit: 'g' }, amount: { [D]: 90 } },
      { id: 'w', name: 'Wasser', createdAt: '2026-12-01', log: {}, goal: { target: 3, step: 0.3, unit: 'L' } },
      { id: 'l', name: 'Lesen', createdAt: '2026-12-01', log: {} },
    ],
  });
  let n = 0;
  const id = () => `n${n++}`;
  assert.equal(migrate(old, id), true);
  assert.equal(migrate(old, id), false);
  const s = sanitize(JSON.parse(JSON.stringify(old)));
  assert.equal(s.habits[0].week, 4);
  assert.deepEqual(s.habits[0].log, { '2026-12-30': true });
  assert.equal(s.habits[1].food, true);
  assert.equal(s.habits[1].goal.target, 160);
  assert.equal(s.habits[1].amount[D], 90);
  assert.equal(s.habits[2].goal.label, 'Glas');
  assert.equal(s.habits[3].week, undefined);
  assert.equal(s.foods.length, 4);
  assert.equal(s.look, 2);
});

test('foods, entries and doses survive saving, junk does not', () => {
  const h = { id: 'p', name: 'Protein', createdAt: D, log: {}, food: true, goal: { target: 50, step: 25, unit: 'g' }, kcal: 2400 };
  eat(h, D, food, 250, { id: 'a', at: '08:00' });
  const s = sanitize({ look: 2, foods: [asOwn(food, 'f'), { name: 'x' }, ...starters(() => 's')], habits: [h, { id: 's', name: 'Supps', createdAt: D, log: {}, items: [{ id: '1', name: 'D3', dose: { n: 2000, unit: 'I.E.' } }, { id: '2', name: 'X', dose: { n: 1, unit: '<b>' } }] }] });
  assert.equal(s.foods.length, 2);
  assert.deepEqual(s.habits[0].eaten[D][0], h.eaten[D][0]);
  assert.equal(s.habits[0].kcal, 2400);
  assert.deepEqual(s.habits[1].items[0].dose, { n: 2000, unit: 'I.E.' });
  assert.equal(s.habits[1].items[1].dose, undefined);
});
