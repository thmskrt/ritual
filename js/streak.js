import { addDays } from './dates.js';

// Rules
// ─────
// • A day counts when it is checked off.
// • Today is always open: not checking it yet never breaks anything.
// • Yesterday may still be checked today ("nachtragen"). Until midnight a
//   missing yesterday puts the streak on hold instead of breaking it.
// • Anything older than yesterday is final.
//
// While yesterday is open and there is a run behind it, the streak is held
// at that run's length and flagged at risk. Today's check-in only adds to
// the count once yesterday is settled, so a gap can never earn a tier.

export function streakState(isDone, today, firstDay) {
  const empty = { count: 0, todayDone: false, yesterdayOpen: false, atRisk: false, runStart: null };
  if (!firstDay || firstDay > today) return empty;

  const todayDone = isDone(today);
  const yesterday = addDays(today, -1);

  if (yesterday < firstDay) {
    return { ...empty, todayDone, count: todayDone ? 1 : 0, runStart: todayDone ? today : null };
  }

  let runBefore = 0;
  let d = addDays(today, -2);
  while (d >= firstDay && isDone(d)) {
    runBefore++;
    d = addDays(d, -1);
  }

  if (isDone(yesterday)) {
    return {
      count: runBefore + 1 + (todayDone ? 1 : 0),
      todayDone,
      yesterdayOpen: false,
      atRisk: false,
      runStart: addDays(yesterday, -runBefore),
    };
  }

  if (runBefore > 0) {
    return {
      count: runBefore,
      todayDone,
      yesterdayOpen: true,
      atRisk: true,
      runStart: addDays(today, -1 - runBefore),
    };
  }

  return {
    count: todayDone ? 1 : 0,
    todayDone,
    yesterdayOpen: true,
    atRisk: false,
    runStart: todayDone ? today : null,
  };
}

// Longest unbroken run between firstDay and today (inclusive).
export function bestRun(isDone, today, firstDay) {
  if (!firstDay || firstDay > today) return 0;
  let best = 0;
  let run = 0;
  for (let d = firstDay; d <= today; d = addDays(d, 1)) {
    if (isDone(d)) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return best;
}

export function totalDone(isDone, today, firstDay) {
  if (!firstDay || firstDay > today) return 0;
  let n = 0;
  for (let d = firstDay; d <= today; d = addDays(d, 1)) if (isDone(d)) n++;
  return n;
}

// ── habits ────────────────────────────────────────────────────────────────

export const habitDoneFn = (habit) => (key) => key >= habit.createdAt && habit.log[key] === true;

export function habitStreak(habit, today, from = null) {
  return streakState(habitDoneFn(habit), today, from && from > habit.createdAt ? from : habit.createdAt);
}

// Days that may still be toggled for a habit: today and, as a grace day,
// yesterday — never before the habit existed.
export function canToggle(habit, key, today) {
  if (key < habit.createdAt) return false;
  return key === today || key === addDays(today, -1);
}

// ── the card ──────────────────────────────────────────────────────────────
// The card counts complete days: every ritual that existed on that day was
// checked. Days before the first ritual do not exist for the card.

export function firstDayOf(habits) {
  let first = null;
  for (const h of habits) if (!first || h.createdAt < first) first = h.createdAt;
  return first;
}

export const DAY_MIN = 5;

export const dayCompleteFn = (habits) => (key) => {
  let active = 0, done = 0;
  for (const h of habits) {
    if (h.createdAt > key) continue;
    active++;
    if (h.log[key] === true) done++;
  }
  return active > 0 && done >= Math.min(DAY_MIN, active);
};

// `from` is the day the person reset their streak: nothing before it counts.
export function cardStreak(habits, today, from = null) {
  let first = firstDayOf(habits);
  if (first && from && from > first) first = from;
  return streakState(dayCompleteFn(habits), today, first);
}
