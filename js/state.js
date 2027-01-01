import { todayKey } from './dates.js';
import { save } from './store.js';

// What the whole app shares: the saved state and the current day. Whoever
// changes something calls changed(); every open view then paints itself.

export const app = { state: null, today: todayKey() };

const views = new Set();
export function watch(fn) {
  views.add(fn);
  return () => views.delete(fn);
}

let warned = false;
export function changed() {
  if (!save(app.state) && !warned) {
    warned = true;
    document.dispatchEvent(new CustomEvent('ritual:full'));
  }
  repaint();
}
export const repaint = () => [...views].forEach((fn) => fn());

export const habit = (id) => app.state.habits.find((h) => h.id === id);
