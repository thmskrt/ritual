import { starters } from './foods.js';

// ── One-time changes ──────────────────────────────────────────────────────
// For tasks from before the redesign: training counts per week, protein is
// counted from food, water is drunk by the glass. Nothing that was logged is
// touched, and each of it can be changed back by editing the task.

const isTraining = (n) => /training|gym|workout|krafttr|fitness/i.test(n);
const isProtein = (n) => /protein|eiwei/i.test(n);
const isWater = (n) => /wasser|trink/i.test(n);

export function migrate(state, newId) {
  if (state.look === 2) return false;
  state.look = 2;
  for (const h of state.habits) {
    if (isTraining(h.name) && !h.goal && !h.items && !h.week) h.week = 4;
    else if (isProtein(h.name) && !h.items) {
      if (!h.goal) h.goal = { target: 150, step: 25, unit: 'g' };
      if (!/^g(ramm)?$/i.test(h.goal.unit)) continue;
      h.goal.unit = 'g';
      h.food = true;
      h.eaten ??= {};
      h.amount ??= {};
    } else if (isWater(h.name) && h.goal && !h.goal.label) h.goal.label = 'Glas';
  }
  if (state.habits.some((h) => h.food) && !state.foods.length) state.foods = starters(newId);
  return true;
}
