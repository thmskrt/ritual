import { setAmount } from './days.js';
import { addDays } from './dates.js';

// ── Food ──────────────────────────────────────────────────────────────────
// A task with habit.food = true counts protein (habit.goal, in grams) from
// what was eaten: habit.eaten = { day: [entry] }. The person's own foods are
// kept in state.foods. A food's values belong to `base` of its unit: 100 g,
// 100 ml, or one portion for things entered by hand.

const KEEP_DAYS = 400;
const r1 = (n) => Math.round(n * 10) / 10;

export const proteinOf = (f, q = f.portion) => r1((f.protein * q) / f.base);
export const kcalOf = (f, q = f.portion) => Math.round((f.kcal * q) / f.base);

export const eatenOn = (h, key) => h.eaten?.[key] ?? [];
export const kcalOn = (h, key) => eatenOn(h, key).reduce((s, e) => s + e.kcal, 0);

export function eat(h, key, food, q, { id, at }) {
  const entry = { id, food: food.id, name: food.name, q, unit: food.unit, protein: proteinOf(food, q), kcal: kcalOf(food, q), at };
  h.eaten ??= {};
  (h.eaten[key] ??= []).push(entry);
  setAmount(h, key, (h.amount?.[key] ?? 0) + entry.protein);
  const oldest = addDays(key, -KEEP_DAYS);
  for (const k of Object.keys(h.eaten)) if (k < oldest) delete h.eaten[k];
  return entry;
}

export function uneat(h, key, entryId) {
  const list = eatenOn(h, key);
  const entry = list.find((e) => e.id === entryId);
  if (!entry) return null;
  const rest = list.filter((e) => e !== entry);
  if (rest.length) h.eaten[key] = rest;
  else delete h.eaten[key];
  setAmount(h, key, (h.amount?.[key] ?? 0) - entry.protein);
  return entry;
}

// ── Built-in foods ────────────────────────────────────────────────────────
// Typical values per 100 g or ml, for what has no barcode and for when there
// is no network: name, kcal, protein, usual portion, what that is, unit.

const T = `
Hähnchenbrust, gebraten|165|31|150|1 Filet
Hähnchenbrust, roh|106|23|200|1 Filet
Hähnchenschenkel|215|26|150|1 Stück
Putenbrust|107|24|150|1 Stück
Rinderhackfleisch|212|20|125|1 Portion
Rindersteak|155|23|200|1 Steak
Schweineschnitzel|106|22|150|1 Stück
Frikadelle|240|16|120|1 Stück
Döner|215|12|350|1 Döner
Dürüm|210|11|350|1 Dürüm
Currywurst|250|11|200|1 Portion
Bratwurst|290|13|120|1 Stück
Kochschinken|107|20|60|2 Scheiben
Salami|390|22|30|3 Scheiben
Putenaufschnitt|105|21|60|3 Scheiben
Lachs|208|20|150|1 Filet
Räucherlachs|180|22|75|3 Scheiben
Kabeljau|82|18|150|1 Filet
Garnelen|85|19|125|1 Portion
Thunfisch|110|25|140|1 Dose
Fischstäbchen|200|13|150|5 Stück
Ei|155|13|60|1 Ei
Eier, 3 Stück|155|13|180|3 Eier
Rührei|165|11|180|1 Portion
Skyr|63|11|250|1 Portion
Magerquark|67|12|250|1 Portion
Speisequark 20 %|103|11|250|1 Portion
Griechischer Joghurt|115|6|200|1 Portion
Naturjoghurt|64|4|200|1 Portion
Proteinpudding|77|10|200|1 Becher
Hüttenkäse|98|12|200|1 Becher
Gouda|360|25|30|1 Scheibe
Mozzarella|250|18|125|1 Kugel
Feta|265|16|75|1 Portion
Frischkäse|250|6|30|1 Portion
Parmesan|400|36|20|1 Portion
Harzer Käse|125|28|100|1 Portion
Milch 1,5 %|47|3.4|250|1 Glas|ml
Vollmilch|65|3.4|250|1 Glas|ml
Haferdrink|45|1|250|1 Glas|ml
Sojadrink|39|3.3|250|1 Glas|ml
Whey|382|76|30|1 Shake
Casein|360|80|30|1 Shake
Veganes Proteinpulver|375|72|30|1 Shake
Proteinriegel|360|33|55|1 Riegel
Proteindrink|55|8|330|1 Flasche|ml
Reis, gekocht|130|2.7|200|1 Portion
Nudeln, gekocht|150|5.5|250|1 Portion
Vollkornnudeln, gekocht|140|6|250|1 Portion
Kartoffeln, gekocht|75|2|250|1 Portion
Süßkartoffel|86|1.6|200|1 Stück
Pommes|290|3.5|150|1 Portion
Haferflocken|370|13.5|60|1 Portion
Müsli|370|10|60|1 Portion
Couscous, gekocht|112|3.8|200|1 Portion
Bulgur, gekocht|83|3.1|200|1 Portion
Quinoa, gekocht|120|4.4|200|1 Portion
Brot|240|8|50|1 Scheibe
Vollkornbrot|215|7|50|1 Scheibe
Toast|260|8|25|1 Scheibe
Brötchen|275|9|60|1 Brötchen
Fladenbrot|265|9|100|1 Stück
Wrap|310|8|62|1 Wrap
Pizza Margherita|250|10|350|1 Pizza
Pizza Salami|265|11|350|1 Pizza
Burger|250|13|220|1 Burger
Lasagne|140|7.5|400|1 Portion
Linsen, gekocht|116|9|200|1 Portion
Kichererbsen|130|7.5|150|1 Portion
Kidneybohnen|110|8|150|1 Portion
Hummus|250|7|50|1 Portion
Falafel|290|11|120|5 Stück
Tofu|130|14|150|1 Portion
Räuchertofu|170|17|100|1 Portion
Tempeh|190|19|100|1 Portion
Sojaschnetzel|340|50|50|1 Portion
Erbsen|80|5.5|150|1 Portion
Brokkoli|34|2.8|200|1 Portion
Spinat|23|2.9|200|1 Portion
Karotten|39|0.8|100|1 Stück
Tomate|18|0.9|100|1 Stück
Gurke|12|0.6|100|1 Portion
Paprika|30|1|150|1 Stück
Salat|15|1.3|100|1 Portion
Champignons|22|3|100|1 Portion
Avocado|160|2|100|1/2 Avocado
Mais|90|3|100|1 Portion
Banane|90|1.1|120|1 Banane
Apfel|54|0.3|150|1 Apfel
Orange|47|0.9|150|1 Orange
Beeren|45|0.9|125|1 Portion
Trauben|70|0.7|125|1 Portion
Datteln|285|2.5|24|3 Stück
Mango|62|0.6|150|1 Portion
Mandeln|600|21|25|1 Handvoll
Walnüsse|700|15|25|1 Handvoll
Cashews|570|18|25|1 Handvoll
Erdnüsse|600|26|25|1 Handvoll
Erdnussmus|620|26|15|1 Esslöffel
Nussmix|610|20|25|1 Handvoll
Chiasamen|445|17|15|1 Esslöffel
Olivenöl|884|0|10|1 Esslöffel
Butter|745|0.7|10|1 Portion
Honig|320|0.4|20|1 Esslöffel
Marmelade|250|0.4|20|1 Esslöffel
Nutella|539|6.3|15|1 Teelöffel
Schokolade|540|7|25|1 Riegel
Zartbitterschokolade|550|8|25|1 Riegel
Chips|540|6|50|1 Portion
Gummibärchen|340|6.5|50|1 Portion
Eis|200|3.5|100|2 Kugeln
Kuchen|350|5|100|1 Stück
Croissant|410|8|60|1 Croissant
Cappuccino|38|2|200|1 Tasse|ml
Cola|42|0|330|1 Dose|ml
Apfelschorle|26|0|330|1 Glas|ml
Orangensaft|45|0.7|200|1 Glas|ml
Bier|42|0.5|500|1 Flasche|ml
Gemüsesuppe|35|1.5|350|1 Teller
Linsensuppe|75|4.5|350|1 Teller
Sushi|150|5.5|200|8 Stück
Reis mit Hähnchen|140|11|400|1 Teller
Spaghetti Bolognese|130|7|400|1 Teller
Chili con Carne|110|8|350|1 Teller
Pfannkuchen|200|7|100|1 Stück
`;

export const BUILT_IN = T.trim().split('\n').map((line) => {
  const [name, kcal, protein, portion, label, unit = 'g'] = line.split('|');
  return { key: `t:${name}`, name, brand: '', kcal: +kcal, protein: +protein, base: 100, unit, portion: +portion, label };
});

const STARTERS = ['Whey', 'Skyr', 'Thunfisch', 'Eier, 3 Stück'];
export const starters = (newId) => STARTERS.map((name) => asOwn(BUILT_IN.find((f) => f.name === name), newId()));

// what is kept of a food the person uses
export function asOwn(f, id) {
  return { id, key: f.key, name: f.name, brand: f.brand ?? '', kcal: f.kcal, protein: f.protein, base: f.base, unit: f.unit, portion: f.portion, label: f.label ?? '' };
}

const plain = (s) => String(s).toLowerCase().replaceAll('ß', 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (q) => plain(q).split(/[^a-z0-9%]+/).filter(Boolean);

// how well a name answers a search: 0 is not at all
export function match(f, q) {
  const ws = words(q);
  if (!ws.length) return 0;
  const name = plain(f.name);
  const all = `${name} ${plain(f.brand ?? '')}`;
  if (!ws.every((w) => all.includes(w))) return 0;
  const first = name.startsWith(ws[0]) ? 2 : new RegExp(`(^|[^a-z0-9])${ws[0]}`).test(name) ? 1 : 0;
  return 1 + first + 1 / (1 + Math.abs(name.length - ws.join(' ').length) / 8);
}

export const searchIn = (list, q) => list
  .map((f) => [match(f, q), f])
  .filter(([m]) => m > 0)
  .sort((a, b) => b[0] - a[0])
  .map(([, f]) => f);

// ── Open Food Facts ───────────────────────────────────────────────────────
// Free, open database of packaged food, asked only when the person searches.
// https://openfoodfacts.org, data under ODbL. Only the values are used.

const grams = (text) => {
  const all = [...String(text ?? '').matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b/gi)];
  if (!all.length) return null;
  const [, n, u] = all[all.length - 1];
  const f = { kg: 1000, g: 1, ml: 1, cl: 10, l: 1000 }[u.toLowerCase()];
  return { q: Number(n.replace(',', '.')) * f, unit: /l$/i.test(u) ? 'ml' : 'g' };
};

export function fromOFF(p) {
  const n = p.nutriments ?? {};
  const kcal = n['energy-kcal_100g'] ?? (n['energy-kj_100g'] ?? n.energy_100g) / 4.184;
  const protein = n.proteins_100g;
  const name = (p.product_name_de || p.product_name || '').trim();
  if (!name || !Number.isFinite(kcal) || !Number.isFinite(protein) || kcal < 0 || kcal > 950 || protein < 0 || protein > 100) return null;
  const brand = String([].concat(p.brands ?? '')[0] ?? '').split(',')[0].replace(/^[a-z]{2}:/, '').replaceAll('-', ' ').trim().replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());
  const serving = grams(p.serving_size);
  const pack = grams(p.quantity);
  const unit = serving?.unit ?? pack?.unit ?? 'g';
  const ok = (x) => x && x.q >= 5 && x.q <= 600;
  const use = ok(serving) ? serving : ok(pack) && pack.q <= 350 ? pack : null;
  return {
    key: `o:${p.code}`,
    name: name.slice(0, 60),
    brand: brand.slice(0, 40),
    kcal: Math.round(kcal),
    protein: r1(protein),
    base: 100,
    unit,
    portion: use ? Math.round(use.q) : 100,
    label: use === pack && use ? '1 Packung' : use ? '1 Portion' : '',
    pack: pack && pack.q <= 2000 ? Math.round(pack.q) : null,
    seen: p.unique_scans_n ?? 0,
  };
}

const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_size,quantity,unique_scans_n';

async function hits(q, size, signal) {
  // the search reads a small query language; only words are passed on
  const text = words(q).length ? String(q).replace(/[^\p{L}\p{N}%.,\s-]/gu, ' ').trim() : '';
  if (!text) return [];
  const ask = (query) => {
    const url = new URL('https://search.openfoodfacts.org/search');
    url.search = new URLSearchParams({ q: query, langs: 'de,en', page_size: size, fields: FIELDS });
    return fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  };
  // the name of this field has changed before; then search everywhere
  let res = await ask(`${text} countries:"en:germany"`);
  if (res.status === 400) res = await ask(text);
  if (!res.ok) throw new Error(`Suche ${res.status}`);
  return (await res.json()).hits ?? [];
}

export function rank(list, q) {
  const seen = new Set();
  return list
    .map((f) => [match(f, q) + Math.min(1.5, Math.log10(1 + f.seen)), f])
    .sort((a, b) => b[0] - a[0])
    .map(([, f]) => f)
    .filter((f) => {
      const k = `${plain(f.name)}|${plain(f.brand)}`;
      return !seen.has(k) && seen.add(k);
    });
}

export async function searchOnline(q, signal) {
  return rank((await hits(q, 40, signal)).map(fromOFF).filter(Boolean), q).slice(0, 25);
}
