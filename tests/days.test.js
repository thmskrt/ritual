import { test } from 'node:test';
import assert from 'node:assert/strict';

import { canChange, dayScore, progress, setAmount, setCheck, weekCount, weekKeys } from '../js/days.js';

const D = '2027-01-01'; // a Friday

test('a week runs from Monday to Sunday, across the turn of the year', () => {
  assert.deepEqual(weekKeys(D), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
});

test('a weekly task counts the days of its week and not those before', () => {
  const h = { week: 4, createdAt: '2026-12-01', log: { '2026-12-27': true, '2026-12-28': true, '2026-12-30': true } };
  assert.equal(weekCount(h, D), 2);
  assert.equal(progress(h, D), 0.5);
  setCheck(h, D, true);
  assert.equal(progress(h, D), 0.75);
  assert.equal(progress(h, '2026-12-27'), 0.25);
});

test('amounts fill the ring and close it only at the target', () => {
  const h = { goal: { target: 3, step: 0.3 }, createdAt: '2026-12-01', log: {} };
  for (let i = 0; i < 9; i++) setAmount(h, D, (h.amount?.[D] ?? 0) + 0.3);
  assert.equal(h.amount[D], 2.7);
  assert.equal(h.log[D], undefined);
  setAmount(h, D, h.amount[D] + 0.3);
  assert.equal(h.log[D], true);
  assert.equal(progress(h, D), 1);
  setAmount(h, D, 0);
  assert.deepEqual([h.amount, h.log], [{}, {}]);
});

test('the day is the average of its daily tasks; weekly ones and later ones stay out', () => {
  const hs = [
    { createdAt: '2026-12-01', log: { [D]: true } },
    { createdAt: '2026-12-01', log: {}, goal: { target: 4, step: 1 }, amount: { [D]: 2 } },
    { createdAt: '2026-12-01', log: {}, week: 3 },
    { createdAt: '2027-01-02', log: {} },
  ];
  assert.equal(dayScore(hs, D), 0.75);
  assert.equal(dayScore(hs, '2026-11-30'), null);
});

test('only today and yesterday can be changed', () => {
  const h = { createdAt: '2026-12-31', log: {} };
  assert.equal(canChange(h, D, D), true);
  assert.equal(canChange(h, '2026-12-31', D), true);
  assert.equal(canChange(h, '2026-12-30', D), false);
  assert.equal(canChange(h, '2027-01-02', D), false);
});
