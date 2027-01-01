import { isValidKey, todayKey } from './dates.js';
import { MAX_ITEMS } from './items.js';

const KEY = 'ritual.state.v1';

export function blankState(today = todayKey()) {
  return {
    version: 1,
    onboarded: false,
    profile: { name: '', since: today },
    settings: { sound: true, haptics: true },
    habits: [],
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

// What a ritual may carry beyond its checks: a symbol, and a daily amount
// to reach (target, how much one tap adds, the unit) with the amounts kept, or
// a list to take one after the other (js/items.js).
function extras(h) {
  const out = {};
  if (typeof h.icon === 'string' && /^[a-z]{2,16}$/.test(h.icon)) out.icon = h.icon;
  const g = h.goal;
  if (g && positive(g.target) && positive(g.step)) {
    out.goal = {
      target: Math.min(g.target, 1e6),
      step: Math.min(g.step, 1e6),
      unit: typeof g.unit === 'string' ? g.unit.trim().slice(0, 12) : '',
    };
    out.amount = Object.fromEntries(
      Object.entries(h.amount ?? {}).filter(([k, v]) => isValidKey(k) && positive(v)),
    );
  } else if (Array.isArray(h.items)) {
    const seen = new Set();
    const items = h.items
      .filter((it) => it && typeof it.name === 'string' && it.name.trim())
      .map((it) => ({ id: typeof it.id === 'string' && it.id ? it.id : newId(), name: it.name.trim().slice(0, 60) }))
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
    lists: input.lists === true,
    ack: {
      card: Number.isInteger(input.ack?.card) ? input.ack.card : 0,
      habits: typeof input.ack?.habits === 'object' && input.ack.habits ? { ...input.ack.habits } : {},
    },
  };
}
