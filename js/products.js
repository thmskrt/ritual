// ── Products ──────────────────────────────────────────────────────────────
// What a ritual shows large on its page. A picture the person added always
// wins; without one the name decides which of the built-in shots stands in.

// built-in shots: width and height of the file, and for the blank packages
// where the label sits (top, height, width in %), so the name can be set on it
export const SHOTS = {
  dumbbells: { w: 853, h: 579 },
  miswak: { w: 537, h: 873 },
  tub: { w: 652, h: 870, label: [36, 50, 84] },
  pills: { w: 456, h: 858, label: [42, 42, 84] },
  dropper: { w: 384, h: 940, label: [61, 27, 84] },
};
// where the water stands in the bottle's picture, in % of its height from the
// top, and how wide the bottle is from there down, in % of its width
export const BOTTLE_SHAPE = {
  top: 15.65,
  bottom: 98.73,
  widths: [51.2, 70.5, 83.3, 91, 92.1, 92.1, 91.5, 88.6, 83.9, 85.1, 91.5, 89.8, 89.2, 91, 90.4, 90.4, 89.8, 61.7],
};
export const shotURL = (id) => `img/${id}.webp`;

const LITRES = { l: 1, liter: 1, ml: 0.001, cl: 0.01, 'gläser': 0.25, glas: 0.25 };
export const BOTTLE = 1.5;

// the amount of a water ritual in litres, or null when it is not about water
export function litres(h, amount) {
  const f = LITRES[h.goal?.unit?.trim().toLowerCase()];
  return f ? amount * f : null;
}

const PACKAGE = [
  [/minoxidil|tropfen|serum|\böl\b/, 'dropper'],
  [/kreatin|creatin|protein|eiwei|whey|essentials|pulver|eaa|bcaa|booster|kollagen/, 'tub'],
  [/supp|vitamin|zink|magnesium|omega|eisen|kapsel|tablett|medik|ashwa|melatonin|histidin|komplex/, 'pills'],
];
const packageFor = (name) => PACKAGE.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? null;

export const itemShot = (name) => packageFor(name) ?? 'pills';

// 'water', the id of a shot, or null: then the ritual's symbol stands there
export function habitShot(h) {
  const n = h.name.toLowerCase();
  if (/miswak|siwak/.test(n)) return 'miswak';
  if (litres(h, 1) !== null && (/wasser|trink/.test(n) || h.icon === 'drop' || h.icon === 'glass')) return 'water';
  const pack = packageFor(n);
  if (pack) return pack;
  if (/training|gym|kraft|workout|hantel/.test(n) || h.icon === 'dumbbell') return 'dumbbells';
  return null;
}

// Where the bottle and the glasses stand after `amount` of a water ritual.
// A bottle that has just run dry is replaced by the next one while the
// target is not reached.
export function waterState(h, amount) {
  const drunk = litres(h, amount);
  const target = litres(h, h.goal.target);
  const bottles = Math.max(1, Math.ceil(target / BOTTLE - 1e-6));
  let n = Math.floor(drunk / BOTTLE + 1e-6);
  let level = 1 - (drunk - n * BOTTLE) / BOTTLE;
  if (n > 0 && level > 1 - 1e-6 && drunk >= target - 1e-6) { n--; level = 0; }
  return {
    bottle: n + 1,
    bottles: Math.max(bottles, n + 1),
    level: Math.max(0, Math.min(1, level)),
    glasses: amount > 0 ? Math.max(1, Math.round(amount / h.goal.step)) : 0,
  };
}

const SEARCH = [[/protein|eiwei/, 'ESN Designer Whey Protein']];
export const searchTerm = (name) => SEARCH.find(([re]) => re.test(name.toLowerCase()) && !/esn|whey/i.test(name))?.[1] ?? name;
export const searchURL = (q) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(q)}`;
