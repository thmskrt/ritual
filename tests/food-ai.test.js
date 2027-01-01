import { test } from 'node:test';
import assert from 'node:assert/strict';

import { explain, readEstimate } from '../js/food-ai.js';
import { eat, kcalOf, proteinOf } from '../js/foods.js';
import { sanitize } from '../js/store.js';

const D = '2027-01-01';

test('an estimate becomes food that can be changed in amount', () => {
  const { foods, note } = readEstimate({ essen: [{ name: ' Reis ', menge: 200, einheit: 'g', kcal: 260, protein: 5.4 }, { name: 'Cola', menge: 330, einheit: 'ml', kcal: 139, protein: 0 }], hinweis: 'Öl geschätzt.' });
  assert.equal(note, 'Öl geschätzt.');
  assert.deepEqual([foods[0].name, foods[0].unit, foods[1].unit], ['Reis', 'g', 'ml']);
  assert.equal(kcalOf(foods[0]), 260);
  assert.equal(kcalOf(foods[0], 100), 130);
  assert.equal(proteinOf(foods[0], 400), 10.8);
});

test('nonsense is left out', () => {
  const x = { name: 'X', menge: 100, einheit: 'g', kcal: 100, protein: 5 };
  const bad = [{ ...x, name: '' }, { ...x, menge: 0 }, { ...x, menge: -5 }, { ...x, kcal: '100' }, { ...x, protein: NaN }, { ...x, kcal: 1e9 }, null];
  assert.deepEqual(readEstimate({ essen: bad }), { foods: [], note: '' });
  for (const v of [null, {}, { essen: 'x' }, []]) assert.deepEqual(readEstimate(v).foods, []);
});

test('what was eaten from a photo survives saving', () => {
  const [food] = readEstimate({ essen: [{ name: 'Lachs', menge: 150, einheit: 'g', kcal: 312, protein: 30 }], hinweis: '' }).foods;
  const h = { id: 'p', name: 'Protein', createdAt: D, log: {}, food: true, goal: { target: 50, step: 25, unit: 'g' } };
  eat(h, D, food, 150, { id: 'a', at: '12:00' });
  const s = sanitize({ look: 2, habits: [h] }).habits[0];
  assert.deepEqual(s.eaten[D][0], h.eaten[D][0]);
  assert.equal(s.amount[D], 30);
});

test('errors say what to do', () => {
  assert.equal(explain({ status: 401 }).key, true);
  assert.match(explain({ status: 402 }).text, /Guthaben/);
  assert.match(explain({ status: 529 }).text, /überlastet/);
  assert.match(explain({ status: undefined }).text, /nicht erreichbar/);
  assert.match(explain(new Error('max_tokens')).text, /Schätzen/);
  assert.ok(explain(undefined).text);
});
