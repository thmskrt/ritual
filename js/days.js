import { addDays, weekdayIndex } from './dates.js';
import { takenOn } from './items.js';

// ── What counts as done ───────────────────────────────────────────────────
// A daily task is done on a day, a weekly one (habit.week = how often) when
// enough days of its week, Monday to Sunday, are checked.

export const isWeekly = (h) => Number.isInteger(h.week);

export function weekKeys(key) {
  const monday = addDays(key, -weekdayIndex(key));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
export const weekCount = (h, key) => weekKeys(key).filter((k) => k <= key && h.log[k] === true).length;

// 0 … 1, what the ring shows
export function progress(h, key) {
  if (isWeekly(h)) return Math.min(1, weekCount(h, key) / h.week);
  if (h.log[key] === true) return 1;
  if (h.goal) return Math.min(0.99, (h.amount?.[key] ?? 0) / h.goal.target);
  if (h.items) return takenOn(h, key).length / h.items.length;
  return 0;
}

// Today and yesterday can still be changed, older days are settled.
export const canChange = (h, key, today) => key >= h.createdAt && (key === today || key === addDays(today, -1));

// how much of a day's daily tasks is done, or null when there were none
export function dayScore(habits, key) {
  const then = habits.filter((h) => !isWeekly(h) && h.createdAt <= key);
  if (!then.length) return null;
  return then.reduce((sum, h) => sum + progress(h, key), 0) / then.length;
}

export const firstDay = (habits, fallback) => habits.reduce((min, h) => (h.createdAt < min ? h.createdAt : min), fallback);

// ── Changing a day ────────────────────────────────────────────────────────

export function setAmount(h, key, value) {
  const v = Math.max(0, Math.round(value * 1000) / 1000);
  h.amount ??= {};
  if (v > 0) h.amount[key] = v;
  else delete h.amount[key];
  if (v >= h.goal.target - 1e-9) h.log[key] = true;
  else delete h.log[key];
}

export function setCheck(h, key, on) {
  if (on) h.log[key] = true;
  else delete h.log[key];
}
