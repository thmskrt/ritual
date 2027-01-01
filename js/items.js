import { addDays } from './dates.js';

// A dose is an amount with its unit: { n: 2000, unit: 'I.E.' }
export const UNITS = ['I.E.', 'µg', 'mg', 'g', 'ml', 'Kapsel', 'Tablette', 'Tropfen', 'Sticks'];
const MANY = { Kapsel: 'Kapseln', Tablette: 'Tabletten' };
export const doseText = (d) => (d ? `${d.n.toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: d.n >= 10000 })} ${d.n !== 1 && MANY[d.unit] ? MANY[d.unit] : d.unit}` : '');
// what a product is usually measured in
export const usualUnit = (name) => (/d3|vitamin[- ]?[ade]\b|\bk2/i.test(name) ? 'I.E.' : /kreatin|creatin|eaa|bcaa|essentials|pulver|kollagen|glycin/i.test(name) ? 'g' : /komplex|multi|omega|probio/i.test(name) ? 'Kapsel' : /minoxidil|serum|öl/i.test(name) ? 'ml' : /b12|folat|selen|jod/i.test(name) ? 'µg' : 'mg');

// ── Lists ─────────────────────────────────────────────────────────────────
// A ritual can be a list of things taken one after the other (supplements).
// habit.items = [{ id, name, dose }] in the order they are taken, and
// habit.taken = { day: [item ids] }. The day counts once all are taken.

export const MAX_ITEMS = 20;

export const takenOn = (h, key) => {
  const got = new Set(h.taken?.[key] ?? []);
  return h.items.filter((it) => got.has(it.id)).map((it) => it.id);
};

// the first one still to take, or null when the list is done
export const nextItem = (h, key) => {
  const got = new Set(takenOn(h, key));
  return h.items.find((it) => !got.has(it.id)) ?? null;
};

export function setTaken(h, key, ids) {
  h.taken ??= {};
  const want = new Set(ids);
  const got = h.items.filter((it) => want.has(it.id)).map((it) => it.id);
  if (got.length) h.taken[key] = got;
  else delete h.taken[key];
  if (got.length === h.items.length) h.log[key] = true;
  else delete h.log[key];
  // only today and yesterday can still change; older lists are settled
  const oldest = addDays(key, -2);
  for (const k of Object.keys(h.taken)) if (k < oldest) delete h.taken[k];
}

export function setItem(h, key, itemId, on) {
  const ids = takenOn(h, key).filter((id) => id !== itemId);
  if (on) ids.push(itemId);
  setTaken(h, key, ids);
}

// A new or changed list. Today is settled again by what has been taken; a
// day that was already complete without a list stays complete.
export function setItems(h, items, today) {
  const wasList = Boolean(h.items);
  const wasDone = h.log[today] === true;
  h.items = items;
  if (!wasList && wasDone) setTaken(h, today, items.map((it) => it.id));
  else setTaken(h, today, h.taken?.[today] ?? []);
}

// "Kreatin, Zink" or one name per line
export const splitNames = (text) => String(text).split(/[\n,;]+/).map((s) => s.trim().slice(0, 60)).filter(Boolean);

export const SUPPLEMENTS = [
  'ESN Kreatin',
  'Vitamin D3 Köhler',
  'Zink-Histidin Bärbel Drexel',
  'Vitamin-B-Komplex Dr. med. Sebastian Plause',
  'Magnesium Diasporal',
  'ESN Essentials',
];
export const isSupplements = (name) => /\bsupp/i.test(name);

// Once, for rituals from before there were lists: "Supplements" gets its own.
export function seedLists(state, today, newId) {
  if (state.lists) return false;
  state.lists = true;
  for (const h of state.habits) {
    if (h.items || h.goal || !isSupplements(h.name)) continue;
    setItems(h, SUPPLEMENTS.map((name) => ({ id: newId(), name })), today);
  }
  return true;
}
