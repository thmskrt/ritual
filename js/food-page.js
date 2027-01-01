import { ICON, closeSheet, createBar, createNumber, fit, h, num, openSheet, parseNum, play, rise, sureButton, toast } from './ui.js';
import { app, changed } from './state.js';
import { BUILT_IN, asOwn, eat, eatenOn, kcalOf, kcalOn, match, proteinOf, searchIn, searchOnline, uneat } from './foods.js';
import { newId } from './store.js';
import { keyed, visual, visualKey } from './view.js';
import { celebrate, todayScore } from './today.js';
import { findPicture } from './picture-sheet.js';
import { photoButton } from './photo-sheet.js';
import { feedback } from './sound.js';

// ── Protein and calories ──────────────────────────────────────────────────
// What was eaten fills the day. The own foods stand ready with their usual
// portion; anything else is found by name, with its values filled in.

const clock = () => new Date().toTimeString().slice(0, 5);
const g = (n) => `${num(n, 0)}\u00a0g`;
const portionText = (f) => f.label || `${num(f.portion)}\u00a0${f.unit}`;

export function buildFood(body, get, key) {
  const big = h('b');
  const number = createNumber(big);
  const of = h('span.food-of');
  const bar = createBar('pink');
  const kcal = h('b');
  const kcalNum = createNumber(kcal);
  const kcalOfText = h('span.food-of');
  const kbar = createBar('amber');
  kbar.el.classList.add('is-slim');
  const own = h('div.rows.is-food');
  const today = h('div.rows.is-eaten');
  const todayPart = h('section', h('h2.part', 'Gegessen'), today);
  body.append(
    h('div.food-head', h('div.big-number', big, h('i', 'g')), of), bar.el,
    h('div.food-head.is-kcal', h('div.mid-number', kcal, h('i', 'kcal')), kcalOfText), kbar.el,
    own,
    h('button.text-btn.is-add', { onclick: () => searchFood(get, key) }, 'Essen hinzufügen'),
    todayPart,
  );

  const paintOwn = keyed(own, (f) => {
    const slot = h('span.row-pic');
    const name = h('b');
    const sub = h('small');
    const plus = h('button.plus');
    let cur = f;
    let pic = '';
    const main = h('div.row-main', { role: 'button', tabIndex: 0, onclick: () => portionSheet(get, key, cur) }, slot, h('span.row-text', name, sub));
    main.addEventListener('keydown', (e) => { if (e.target === main && e.key === 'Enter') portionSheet(get, key, cur); });
    plus.addEventListener('click', () => take(get, key, cur, cur.portion, plus));
    return {
      el: h('div.row', main, plus),
      update(x) {
        cur = x;
        const k = visualKey(x.id);
        if (k !== pic) { pic = k; slot.replaceChildren(visual(x.id, 'search', { name: x.name, onfind: () => findPicture(cur.id, [cur.brand, cur.name].filter(Boolean).join(' ')) })); }
        name.textContent = x.name;
        sub.textContent = portionText(x);
        plus.textContent = `+${g(proteinOf(x))}`;
        plus.setAttribute('aria-label', `${x.name}, ${portionText(x)}, ${g(proteinOf(x))} Protein eintragen`);
      },
    };
  });

  const paintToday = keyed(today, (e) => ({
    el: h('div.row',
      h('span.row-text', h('b', e.name), h('small', [e.at, `${num(e.q)}\u00a0${e.unit}`, `${num(e.kcal)}\u00a0kcal`].filter(Boolean).join(' · '))),
      h('em', g(e.protein)),
      h('button.row-x', { 'aria-label': `${e.name} entfernen`, html: ICON.close, onclick: () => undoEntry(get, key, e) })),
  }));

  return (animate) => {
    const t = get();
    const v = t.amount?.[key] ?? 0;
    const list = eatenOn(t, key);
    number.set(v, animate);
    of.textContent = `von ${g(t.goal.target)}`;
    // a cut where one thing eaten ends and the next begins
    let sum = v - list.reduce((s, e) => s + e.protein, 0);
    const full = Math.max(v, t.goal.target);
    const cuts = list.map((e) => { const at = sum / full; sum += e.protein; return at; });
    bar.set(v / t.goal.target, { animate, cuts });
    const k = kcalOn(t, key);
    kcalNum.set(k, animate);
    kcalOfText.textContent = t.kcal ? `von ${num(t.kcal)}\u00a0kcal` : '';
    kbar.el.hidden = !t.kcal;
    if (t.kcal) kbar.set(k / t.kcal, { animate });
    paintOwn(app.state.foods, { animate });
    paintToday([...list].reverse(), { animate });
    todayPart.hidden = !list.length;
  };
}

function take(get, key, food, q, from) {
  const t = get();
  const before = todayScore();
  const had = t.log[key] === true;
  eat(t, key, food, q, { id: newId(), at: key === app.today ? clock() : '' });
  changed();
  if (from) rise(from, `+${g(proteinOf(food, q))}`, 'pink');
  if (!had && t.log[key]) { if (!celebrate(before)) feedback.check(1, 1); } else feedback.fill(Math.min(1, (t.amount[key] ?? 0) / t.goal.target));
}

function undoEntry(get, key, e) {
  const gone = uneat(get(), key, e.id);
  if (!gone) return;
  changed();
  feedback.uncheck();
  toast(`${e.name} entfernt`, () => {
    const t = get();
    if (!t) return;
    eat(t, key, { id: gone.food, name: gone.name, unit: gone.unit, protein: gone.protein, kcal: gone.kcal, base: gone.q || 1 }, gone.q || 1, { id: gone.id, at: gone.at });
    changed();
  });
}

// ── How much of it ────────────────────────────────────────────────────────

const known = (f) => app.state.foods.find((x) => x === f || (f.key && x.key === f.key));

function portionSheet(get, key, food, after) {
  const mine = known(food);
  const f = mine ?? food;
  const input = h('input', { type: 'text', inputMode: 'decimal', value: num(f.portion), 'aria-label': 'Menge', autocomplete: 'off' });
  input.addEventListener('focus', () => setTimeout(() => input.select(), 0));
  const protein = h('b');
  const kcal = h('b');
  const d = openSheet({
    title: f.name,
    build(body) {
      const go = h('button.big-btn', 'Gegessen');
      const q = () => Math.min(parseNum(input.value), 5000);
      const paint = () => {
        const n = q();
        const ok = n > 0;
        fit(input);
        protein.textContent = ok ? num(proteinOf(f, n)) : '–';
        kcal.textContent = ok ? num(kcalOf(f, n)) : '–';
        go.disabled = !ok;
        chips.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.q) === n));
      };
      const sizes = new Map([[f.portion / 2, 'Halbe'], [f.portion, f.label || 'Portion'], [f.portion * 2, 'Doppelte']]);
      if (f.pack && !sizes.has(f.pack)) sizes.set(f.pack, 'Packung');
      const chips = h('div.chips', [...sizes].map(([n, text]) => {
        const b = h('button', { onclick: () => { input.value = num(n); feedback.soft(); paint(); } }, text);
        b.dataset.q = n;
        return b;
      }));
      input.addEventListener('input', paint);
      go.addEventListener('click', () => {
        const n = q();
        if (!(n > 0)) return;
        let own = known(f);
        if (!own) {
          own = asOwn({ ...f, portion: n, label: n === f.portion ? f.label : '' }, newId());
          app.state.foods.unshift(own);
        }
        closeSheet(d);
        after?.();
        take(get, key, own, n);
      });
      body.append(
        f.brand ? h('p.sheet-sub', f.brand) : '',
        h('div.facts', h('div.is-pink', protein, h('span', 'g Protein')), h('div.is-amber', kcal, h('span', 'kcal'))),
        h('label.big-input', input, h('span', f.unit)),
        chips,
        go,
      );
      if (mine) {
        body.append(h('div.sheet-links',
          h('button.text-btn', { onclick: () => { closeSheet(d); foodForm({ food: mine }); } }, 'Werte ändern'),
          sureButton('Aus der Liste entfernen', 'Wirklich entfernen?', () => {
            app.state.foods = app.state.foods.filter((x) => x !== mine);
            closeSheet(d);
            changed();
          })));
      }
      paint();
    },
  });
}

// ── Finding food ──────────────────────────────────────────────────────────

function searchFood(get, key) {
  const input = h('input', { type: 'search', placeholder: 'Lebensmittel oder Marke', 'aria-label': 'Lebensmittel suchen', autocomplete: 'off', enterKeyHint: 'search' });
  input.setAttribute('autocorrect', 'off');
  const results = h('div.rows.is-results');
  const note = h('p.note', { role: 'status' });
  let wait = 0;
  let stop = null;
  let online = [];
  const d = openSheet({
    title: 'Essen hinzufügen',
    cls: '.is-high',
    build(body) {
      const row = (f) => h('button.row', { onclick: () => portionSheet(get, key, f, () => closeSheet(d)) },
        h('span.row-text', h('b', f.name), h('small', [f.brand, portionText(f), `${num(kcalOf(f))}\u00a0kcal`].filter(Boolean).join(' · '))),
        h('em', g(proteinOf(f))));
      const paint = () => {
        const q = input.value.trim();
        const near = q ? [...app.state.foods.filter((f) => match(f, q)), ...searchIn(BUILT_IN, q).filter((f) => !app.state.foods.some((o) => o.key === f.key))].slice(0, 8) : app.state.foods.length ? [] : BUILT_IN.slice(0, 8);
        const taken = new Set(near.map((f) => f.key));
        results.replaceChildren(
          ...near.map(row),
          ...online.filter((f) => !taken.has(f.key)).map(row),
          h('button.text-btn.is-add', { onclick: () => foodForm({ name: q, done: (f) => { closeSheet(d); take(get, key, f, f.portion); } }) }, 'Selbst eintragen'),
        );
      };
      input.addEventListener('input', () => {
        clearTimeout(wait);
        stop?.abort();
        const q = input.value.trim();
        online = [];
        note.textContent = '';
        paint();
        if (q.length < 3) return;
        note.textContent = 'Suche Produkte …';
        wait = setTimeout(async () => {
          const mine = stop = new AbortController();
          const late = setTimeout(() => mine.abort(), 9000);
          try {
            const found = await searchOnline(q, mine.signal);
            if (mine !== stop || input.value.trim() !== q) return;
            online = found;
            note.textContent = '';
          } catch {
            if (mine !== stop || input.value.trim() !== q) return;
            note.textContent = navigator.onLine === false ? 'Offline. Es gibt nur die eingebaute Liste.' : 'Die Produktsuche antwortet gerade nicht.';
          } finally {
            clearTimeout(late);
          }
          paint();
        }, 350);
      });
      body.append(h('label.search', h('span', { html: ICON.find }), input), ...photoButton(get, key, () => closeSheet(d)), note, results, h('p.source', 'Produktwerte: Open Food Facts'));
      paint();
      return () => { clearTimeout(wait); stop?.abort(); };
    },
  });
  input.focus({ preventScroll: true });
}

// ── Entering it by hand ───────────────────────────────────────────────────

export function field(label, input, unit) {
  return h('label.field', h('span', label), input, unit ? h('em', unit) : '');
}
export const textInput = (props) => h('input', { type: 'text', autocomplete: 'off', ...props });

function foodForm({ food, name = '', done }) {
  const f = food;
  const per = f ? f.portion / f.base : 1;
  const n = textInput({ value: f?.name ?? name, maxLength: 60, placeholder: 'z. B. Omas Lasagne' });
  const q = textInput({ inputMode: 'decimal', value: f ? num(f.portion) : '', placeholder: 'z. B. 250' });
  const p = textInput({ inputMode: 'decimal', value: f ? num(f.protein * per, 1) : '', placeholder: '0' });
  const k = textInput({ inputMode: 'decimal', value: f ? num(Math.round(f.kcal * per)) : '', placeholder: '0' });
  const d = openSheet({
    title: f ? 'Werte ändern' : 'Selbst eintragen',
    build(body) {
      const save = h('button.big-btn', f ? 'Sichern' : 'Gegessen');
      const check = () => { save.disabled = !n.value.trim() || !(parseNum(p.value) >= 0 || parseNum(k.value) >= 0); };
      [n, p, k].forEach((x) => x.addEventListener('input', check));
      save.addEventListener('click', () => {
        const portion = parseNum(q.value) > 0 ? parseNum(q.value) : f?.portion ?? 1;
        const unit = f?.unit ?? (portion > 5 ? 'g' : 'Portion');
        const values = { name: n.value.trim().slice(0, 60), protein: Math.max(0, parseNum(p.value) || 0), kcal: Math.max(0, parseNum(k.value) || 0), base: portion, portion, unit };
        closeSheet(d);
        if (f) { Object.assign(f, values, { label: portion === f.portion ? f.label : '' }); changed(); return; }
        const own = asOwn({ key: `m:${newId()}`, ...values }, newId());
        app.state.foods.unshift(own);
        done(own);
      });
      body.append(
        h('div.fields', field('Name', n), field('Portion', q, f?.unit ?? 'g')),
        h('p.fields-title', 'In dieser Portion'),
        h('div.fields', field('Protein', p, 'g'), field('Kalorien', k, 'kcal')),
        save,
      );
      check();
    },
  });
  if (!f) (name ? q : n).focus({ preventScroll: true });
}
