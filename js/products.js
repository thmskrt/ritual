// ── What stands for a task ────────────────────────────────────────────────
// The person's own picture always wins (js/pictures.js). Without one a task
// shows one of the two built-in shots, its symbol, or, when it is about a
// product, an invitation to look for its picture.

export const SHOTS = ['dumbbells', 'miswak'];
export const shotURL = (id) => `img/${id}.webp`;

const PRODUCT = /supp|vitamin|zink|magnesium|omega|eisen|kapsel|tablett|medik|ashwa|melatonin|histidin|komplex|kreatin|creatin|protein|eiwei|whey|essentials|pulver|eaa|bcaa|booster|kollagen|minoxidil|tropfen|serum|creme|\böl\b|wasser|trinken/;

// 'dumbbells' | 'miswak' | 'search' | 'symbol'
export function standIn(h) {
  const n = h.name.toLowerCase();
  if (/miswak|siwak/.test(n)) return 'miswak';
  if (h.food || PRODUCT.test(n)) return 'search';
  if (/training|gym|kraft|workout|hantel/.test(n) || h.icon === 'dumbbell') return 'dumbbells';
  return 'symbol';
}

const LITRES = { l: 1, liter: 1, ml: 0.001, cl: 0.01 };
const BOTTLE = 1.5;

export const isWater = (h) => Boolean(h.goal && LITRES[h.goal.unit?.toLowerCase()]);

// how many bottles a day's water is, at most four fit the page
export function bottles(h) {
  const f = LITRES[h.goal?.unit?.toLowerCase()];
  return f ? Math.max(1, Math.min(4, Math.ceil((h.goal.target * f) / BOTTLE - 1e-6))) : 1;
}

const SEARCH = [
  [/^protein|eiwei/, 'ESN Designer Whey Protein'],
  [/^wasser|trinken/, 'Wasserflasche 1,5 Liter'],
];
export const searchTerm = (name) => SEARCH.find(([re]) => re.test(name.toLowerCase()))?.[1] ?? name;
// Google's picture search, for pictures on white: they cut out best
export const searchURL = (q) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(q)}`;
