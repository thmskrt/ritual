import { isValidKey, todayKey } from './dates.js';
import { MAX_ITEMS, UNITS } from './items.js';

const KEY = 'ritual.state.v1';

export function blankState(today = todayKey()) {
  return {
    version: 1,
    onboarded: false,
    profile: { name: '', since: today },
    settings: { sound: true, haptics: true },
    habits: [],
    // the person's own foods (js/foods.js)
    foods: [],
    // version of the one-time changes in js/migrate.js
    look: 2,
    // lists have been offered to older rituals (js/items.js)
    lists: true,
    // highest tier already celebrated, so a ceremony plays once per climb
    ack: { card: 0, habits: {} },
  };
}

// The first Ritual (still in the archiv-v1 branch) stored
// {habits:[{id,name,created,done:{'YYYY-MM-DD':1}}]} under this key and its
// preferences under 'ritual.prefs'. Its data is carried over once and the old
// keys are left untouched, so going back to that version loses nothing.
const LEGACY_KEY = 'ritual.v1';
const LEGACY_PREFS = 'ritual.prefs';

export function fromLegacy(old, prefs = {}) {
  if (!old || !Array.isArray(old.habits)) return null;
  const habits = old.habits
    .filter((h) => h && typeof h.name === 'string' && isValidKey(h.created))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((h) => ({
      id: typeof h.id === 'string' && h.id ? h.id : newId(),
      name: h.name.slice(0, 60),
      createdAt: h.created,
      log: Object.fromEntries(
        Object.entries(h.done ?? {}).filter(([k, v]) => isValidKey(k) && v).map(([k]) => [k, true]),
      ),
    }));
  if (!habits.length) return null;
  const firstHabit = habits.reduce((min, h) => (h.createdAt < min ? h.createdAt : min), habits[0].createdAt);
  const since = isValidKey(prefs.since) && prefs.since < firstHabit ? prefs.since : firstHabit;
  return sanitize({
    onboarded: true,
    profile: { name: '', since },
    settings: { sound: true, haptics: prefs.haptics !== false },
    habits,
  });
}

function loadLegacy() {
  try {
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    const prefs = JSON.parse(localStorage.getItem(LEGACY_PREFS) || 'null') ?? {};
    return fromLegacy(old, typeof prefs === 'object' ? prefs : {});
  } catch {
    return null;
  }
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return loadLegacy();
    return sanitize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clear() {
  localStorage.removeItem(KEY);
}

export function newId() {
  return (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).slice(0, 12);
}

const positive = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;

const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const amount = (v, max = 1e5) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0);

const dose = (d) => (d && positive(d.n) && UNITS.includes(d.unit) ? { dose: { n: Math.min(d.n, 1e6), unit: d.unit } } : {});

function foods(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .filter((f) => f && typeof f.id === 'string' && f.id && text(f.name, 60) && positive(f.base) && positive(f.portion) && !seen.has(f.id) && seen.add(f.id))
    .map((f) => ({
      id: f.id, key: text(f.key, 80), name: text(f.name, 60), brand: text(f.brand, 40), kcal: amount(f.kcal), protein: amount(f.protein),
      base: f.base, unit: text(f.unit, 12) || 'g', portion: f.portion, label: text(f.label, 30),
    }))
    .slice(0, 300);
}

const eaten = (e) => Object.fromEntries(Object.entries(e ?? {})
  .filter(([k, v]) => isValidKey(k) && Array.isArray(v))
  .map(([k, v]) => [k, v.filter((x) => x && text(x.name, 60)).map((x) => ({
    id: text(x.id, 40) || newId(), food: text(x.food, 40), name: text(x.name, 60), q: amount(x.q), unit: text(x.unit, 12), protein: amount(x.protein), kcal: amount(x.kcal), at: text(x.at, 5),
  }))]));

// What a ritual may carry beyond its checks: a symbol, and a daily amount
// to reach (target, how much one tap adds, the unit) with the amounts kept, or
// a list to take one after the other (js/items.js).
function extras(h) {
  const out = {};
  if (typeof h.icon === 'string' && /^[a-z]{2,16}$/.test(h.icon)) out.icon = h.icon;
  Object.assign(out, dose(h.dose));
  const g = h.goal;
  if (g && positive(g.target) && positive(g.step)) {
    out.goal = {
      target: Math.min(g.target, 1e6),
      step: Math.min(g.step, 1e6),
      unit: typeof g.unit === 'string' ? g.unit.trim().slice(0, 12) : '',
    };
    if (text(g.label, 16)) out.goal.label = text(g.label, 16);
    if (h.food === true) {
      out.food = true;
      out.eaten = eaten(h.eaten);
      if (positive(h.kcal)) out.kcal = Math.min(h.kcal, 2e4);
    }
    out.amount = Object.fromEntries(
      Object.entries(h.amount ?? {}).filter(([k, v]) => isValidKey(k) && positive(v)),
    );
  } else if (Array.isArray(h.items)) {
    const seen = new Set();
    const items = h.items
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it) => ({ id: typeof it.id === 'string' && it.id ? it.id : newId(), name: it.name.trim().slice(0, 60), ...dose(it.dose) }))
      .filter((it) => !seen.has(it.id) && seen.add(it.id))
      .slice(0, MAX_ITEMS);
    if (items.length) {
      out.items = items;
      out.taken = Object.fromEntries(
        Object.entries(h.taken ?? {})
          .filter(([k, v]) => isValidKey(k) && Array.isArray(v))
          .map(([k, v]) => [k, v.filter((id) => seen.has(id))]),
      );
    }
  } else if (Number.isInteger(h.week) && h.week >= 1 && h.week <= 7) {
    out.week = h.week;
  }
  return out;
}

// Accepts anything that looks like saved state and returns a clean copy,
// or throws if it is not usable. Used for both localStorage and imports.
export function sanitize(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.habits)) {
    throw new Error('Keine gültige Ritual-Datei.');
  }
  const base = blankState();
  const since = isValidKey(input.profile?.since) ? input.profile.since : base.profile.since;
  const habits = input.habits
    .filter((h) => h && typeof h.name === 'string' && isValidKey(h.createdAt))
    .map((h) => ({
      id: typeof h.id === 'string' && h.id ? h.id : newId(),
      name: h.name.slice(0, 60),
      createdAt: h.createdAt,
      log: Object.fromEntries(
        Object.entries(h.log ?? {}).filter(([k, v]) => isValidKey(k) && v === true),
      ),
      ...extras(h),
    }));
  return {
    version: 1,
    onboarded: Boolean(input.onboarded ?? habits.length),
    profile: {
      name: typeof input.profile?.name === 'string' ? input.profile.name.slice(0, 32) : '',
      since,
      ...(isValidKey(input.profile?.streakFrom) ? { streakFrom: input.profile.streakFrom } : {}),
    },
    settings: {
      sound: input.settings?.sound !== false,
      haptics: input.settings?.haptics !== false,
    },
    habits,
    foods: foods(input.foods),
    look: input.look === 2 ? 2 : 1,
    lists: input.lists === true,
    ack: {
      card: Number.isInteger(input.ack?.card) ? input.ack.card : 0,
      habits: typeof input.ack?.habits === 'object' && input.ack.habits ? { ...input.ack.habits } : {},
    },
  };
}
