import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addDays, daysBetween, isValidKey } from '../js/dates.js';
import { streakState, bestRun, cardStreak, habitStreak, canToggle } from '../js/streak.js';
import { tierIndex, tierProgress, TIERS } from '../js/tiers.js';

const T = '2026-12-13';

const habit = (createdAt, days) => ({
  id: Math.random().toString(36).slice(2),
  name: 'x',
  createdAt,
  log: Object.fromEntries(days.map((k) => [k, true])),
});

// days offsets relative to T, e.g. run(0, -1, -2)
const at = (...offsets) => offsets.map((o) => addDays(T, o));
const range = (from, to) => {
  const out = [];
  for (let i = from; i <= to; i++) out.push(addDays(T, i));
  return out;
};

test('date arithmetic survives month, year and DST boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-29', 1), '2026-03-30'); // EU DST start
  assert.equal(addDays('2026-10-25', -1), '2026-10-24'); // EU DST end
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysBetween('2026-01-01', '2027-01-01'), 365);
  assert.ok(isValidKey('2026-02-28'));
  assert.ok(!isValidKey('2026-02-30'));
});

test('fresh habit: nothing done, then today done', () => {
  const h = habit(T, []);
  assert.deepEqual(habitStreak(h, T).count, 0);
  h.log[T] = true;
  const s = habitStreak(h, T);
  assert.equal(s.count, 1);
  assert.equal(s.todayDone, true);
  assert.equal(s.yesterdayOpen, false);
});

test('open today does not break a streak', () => {
  const h = habit(addDays(T, -10), range(-5, -1));
  const s = habitStreak(h, T);
  assert.equal(s.count, 5);
  assert.equal(s.atRisk, false);
  assert.equal(s.todayDone, false);
});

test('checking today extends the run', () => {
  const h = habit(addDays(T, -10), range(-5, 0));
  assert.equal(habitStreak(h, T).count, 6);
});

test('missing yesterday holds the streak and flags it at risk', () => {
  const h = habit(addDays(T, -10), range(-5, -2));
  const s = habitStreak(h, T);
  assert.equal(s.count, 4);
  assert.equal(s.atRisk, true);
  assert.equal(s.yesterdayOpen, true);
});

test('today checked while yesterday is open does not add to the held count', () => {
  const h = habit(addDays(T, -10), [...range(-5, -2), T]);
  const s = habitStreak(h, T);
  assert.equal(s.count, 4);
  assert.equal(s.atRisk, true);
});

test('catching up yesterday restores and extends the run', () => {
  const h = habit(addDays(T, -10), [...range(-5, -2), T]);
  h.log[addDays(T, -1)] = true;
  const s = habitStreak(h, T);
  assert.equal(s.count, 6);
  assert.equal(s.atRisk, false);
});

test('a gap older than yesterday is final', () => {
  // -5..-3 done, -2 missing, -1 and today done
  const h = habit(addDays(T, -10), [...range(-5, -3), ...at(-1, 0)]);
  assert.equal(habitStreak(h, T).count, 2);
});

test('the day after a missed catch-up, the old run is gone', () => {
  const h = habit(addDays(T, -10), [...range(-5, -2), T]);
  const tomorrow = addDays(T, 1);
  const s = habitStreak(h, tomorrow);
  assert.equal(s.count, 1);
  assert.equal(s.atRisk, false);
});

test('yesterday open with no run behind it is catchable but not at risk', () => {
  const h = habit(addDays(T, -10), [T]);
  const s = habitStreak(h, T);
  assert.equal(s.count, 1);
  assert.equal(s.yesterdayOpen, true);
  assert.equal(s.atRisk, false);
});

test('a habit created today cannot catch up yesterday', () => {
  const h = habit(T, []);
  assert.equal(canToggle(h, T, T), true);
  assert.equal(canToggle(h, addDays(T, -1), T), false);
  const older = habit(addDays(T, -5), []);
  assert.equal(canToggle(older, addDays(T, -1), T), true);
  assert.equal(canToggle(older, addDays(T, -2), T), false);
  assert.equal(canToggle(older, addDays(T, 1), T), false);
});

test('best run finds the longest historic run', () => {
  const h = habit(addDays(T, -30), [...range(-30, -21), ...range(-3, 0)]);
  const isDone = (k) => h.log[k] === true;
  assert.equal(bestRun(isDone, T, h.createdAt), 10);
});

test('card counts only days where every existing ritual is done', () => {
  const a = habit(addDays(T, -10), range(-10, 0));
  const b = habit(addDays(T, -3), range(-3, 0));
  assert.equal(cardStreak([a, b], T).count, 11);

  b.log[addDays(T, -2)] = false;
  assert.equal(cardStreak([a, b], T).count, 2);
});

test('a ritual added today makes today incomplete until it is done', () => {
  const a = habit(addDays(T, -10), range(-10, 0));
  const b = habit(T, []);
  const s = cardStreak([a, b], T);
  assert.equal(s.todayDone, false);
  assert.equal(s.count, 10);
  b.log[T] = true;
  assert.equal(cardStreak([a, b], T).count, 11);
});

test('card with no rituals is empty', () => {
  assert.equal(cardStreak([], T).count, 0);
});

test('tiers follow the agreed thresholds', () => {
  assert.deepEqual(TIERS.map((t) => t.days), [0, 7, 14, 30, 90, 180, 365]);
  assert.equal(TIERS[TIERS.length - 1].name, 'Onyx');
  assert.equal(tierIndex(0), 0);
  assert.equal(tierIndex(6), 0);
  assert.equal(tierIndex(7), 1);
  assert.equal(tierIndex(13), 1);
  assert.equal(tierIndex(14), 2);
  assert.equal(tierIndex(30), 3);
  assert.equal(tierIndex(89), 3);
  assert.equal(tierIndex(90), 4);
  assert.equal(tierIndex(180), 5);
  assert.equal(tierIndex(364), 5);
  assert.equal(tierIndex(365), 6);
  assert.equal(tierIndex(2000), 6);
});

test('tier progress reports remaining days and saturates at the top', () => {
  assert.deepEqual(tierProgress(10), { idx: 1, next: 2, remaining: 4, ratio: 3 / 7 });
  const top = tierProgress(400);
  assert.equal(top.next, null);
  assert.equal(top.ratio, 1);
});

test('a held streak at 6 days cannot reach the 7-day tier through a gap', () => {
  // six days ending the day before yesterday, yesterday missed, today done
  const h = habit(addDays(T, -20), [...range(-7, -2), T]);
  const s = habitStreak(h, T);
  assert.equal(s.count, 6);
  assert.equal(tierIndex(s.count), 0);
  h.log[addDays(T, -1)] = true;
  assert.equal(tierIndex(habitStreak(h, T).count), 1);
});

test('a streak reset counts only from the reset day on', () => {
  const a = habit(addDays(T, -10), range(-10, 0));
  assert.equal(cardStreak([a], T, T).count, 1);
  assert.equal(cardStreak([a], T, addDays(T, -2)).count, 3);
  delete a.log[T];
  assert.equal(cardStreak([a], T, T).count, 0);
});
