import { ICON, closeSheet, h, num, openSheet, parseNum, sortable, sureButton } from './ui.js';
import { app, changed, watch } from './state.js';
import { MAX_ITEMS, UNITS, isSupplements, setItems, splitNames } from './items.js';
import { setAmount } from './days.js';
import { starters } from './foods.js';
import { newId } from './store.js';
import { isWater, standIn } from './products.js';
import { habitIcon } from './icons.js';
import { visual } from './view.js';
import { field, textInput } from './food-page.js';
import { findPicture } from './picture-sheet.js';
import { remove } from './today.js';
import { feedback } from './sound.js';

// ── A task and what it consists of ────────────────────────────────────────

const KINDS = [['check', 'Abhaken'], ['list', 'Liste'], ['amount', 'Menge'], ['food', 'Essen']];
const kindOf = (t) => (t.food ? 'food' : t.items ? 'list' : t.goal ? 'amount' : 'check');

// what a name suggests, so that little has to be filled in
function suggest(name) {
  const n = name.toLowerCase();
  if (/protein|eiwei|kalorien|essen|ernähr/.test(n)) return { kind: 'food' };
  if (isSupplements(n) || /routine|vitamine|medikamente/.test(n)) return { kind: 'list' };
  if (/wasser|trinken/.test(n)) return { kind: 'amount', target: 3, unit: 'l', step: 0.3, label: 'Glas' };
  if (/schritte/.test(n)) return { kind: 'amount', target: 10000, unit: 'Schritte', step: 1000 };
  if (/lesen|buch/.test(n)) return { kind: 'amount', target: 20, unit: 'Seiten', step: 5 };
  if (/training|gym|kraft|workout|laufen|joggen|sport/.test(n)) return { kind: 'check', week: 4 };
  return { kind: 'check' };
}

function segmented(options, value, onpick, label) {
  const el = h('div.segmented', { role: 'radiogroup', 'aria-label': label });
  const set = (v) => [...el.children].forEach((b) => { const on = b.dataset.v === String(v); b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
  for (const [v, text] of options) {
    const b = h('button', { role: 'radio', onclick: () => { set(v); feedback.soft(); onpick(v); } }, text);
    b.dataset.v = v;
    el.append(b);
  }
  set(value);
  return { el, set };
}

function stepper(value, min, max, onchange) {
  const out = h('b', String(value));
  const go = (d) => { const v = Math.max(min, Math.min(max, value + d)); if (v === value) return; value = v; out.textContent = v; feedback.soft(); onchange(v); };
  return { el: h('span.stepper', h('button', { 'aria-label': 'Weniger', onclick: () => go(-1) }, '–'), out, h('button', { 'aria-label': 'Mehr', onclick: () => go(1) }, '+')), set: (v) => { value = v; out.textContent = v; } };
}

// an amount with its unit, "2000 I.E."
const usualUnit = (name) => (/d3|vitamin[- ]?[ade]\b|\bk2/i.test(name) ? 'I.E.' : /kreatin|creatin|eaa|bcaa|essentials|pulver|kollagen|glycin/i.test(name) ? 'g' : /komplex|multi|omega|probio/i.test(name) ? 'Kapsel' : /minoxidil|serum|öl/i.test(name) ? 'ml' : /b12|folat|selen|jod/i.test(name) ? 'µg' : 'mg');

function doseFields(dose, { compact = false, name = '' } = {}) {
  const n = textInput({ inputMode: 'decimal', value: dose ? num(dose.n).replace(/\./g, '') : '', placeholder: 'Menge', 'aria-label': 'Menge' });
  const unit = h('select', { 'aria-label': 'Einheit' }, UNITS.map((u) => h('option', { value: u }, u)));
  unit.value = dose?.unit ?? usualUnit(name);
  return {
    el: h(`span.dose${compact ? '.is-compact' : ''}`, n, unit),
    get: () => { const v = parseNum(n.value); return v > 0 ? { n: v, unit: unit.value } : undefined; },
  };
}

export const newTask = () => editTask(null);

export function editTask(task) {
  const t = task;
  const id = t?.id ?? newId();
  let kind = t ? kindOf(t) : 'check';
  let week = t?.week ?? 0;
  let touched = Boolean(t);
  const name = textInput({ value: t?.name ?? '', maxLength: 60, placeholder: 'z. B. Lesen' });

  // amount
  const target = textInput({ inputMode: 'decimal', value: t?.goal && !t.food ? num(t.goal.target) : '', placeholder: '3' });
  const unit = textInput({ value: t?.goal && !t.food ? t.goal.unit : '', maxLength: 12, placeholder: 'l, Seiten, Minuten' });
  const step = textInput({ inputMode: 'decimal', value: t?.goal && !t.food ? num(t.goal.step) : '', placeholder: '0,3' });
  const label = textInput({ value: t?.goal?.label ?? '', maxLength: 16, placeholder: 'z. B. Glas' });
  // food
  const protein = textInput({ inputMode: 'decimal', value: t?.food ? num(t.goal.target) : '150', placeholder: '150' });
  const kcal = textInput({ inputMode: 'decimal', value: t?.kcal ? num(t.kcal) : '', placeholder: 'ohne Ziel' });
  const dose = doseFields(t?.dose, { name: t?.name });

  // list
  const rows = h('div.edit-items');
  const make = (it) => {
    const label_ = textInput({ value: it.name, maxLength: 60, 'aria-label': 'Name' });
    const d = doseFields(it.dose, { compact: true, name: it.name });
    const pic = h('span.row-pic');
    const el = h('div.edit-item', pic, h('span.edit-main', label_, d.el), h('button.row-x', { 'aria-label': 'Entfernen', html: ICON.close, onclick: () => { el.remove(); check(); } }), h('span.grip', { html: ICON.grip }));
    el.dataset.id = it.id;
    el._get = () => { const n = label_.value.trim(); const v = d.get(); return n ? { id: it.id, name: n.slice(0, 60), ...(v ? { dose: v } : {}) } : null; };
    el._paint = () => pic.replaceChildren(visual(it.id, 'search', { name: it.name, onfind: () => findPicture(it.id, label_.value || it.name) }));
    pic.addEventListener('click', () => findPicture(it.id, label_.value || it.name));
    label_.addEventListener('input', () => check());
    el._paint();
    return el;
  };
  t?.items?.forEach((it) => rows.append(make(it)));
  sortable(rows, () => {});
  const more = textInput({ placeholder: 'Hinzufügen', maxLength: 400, enterKeyHint: 'done', 'aria-label': 'Zur Liste hinzufügen' });
  const addMore = () => {
    const names = splitNames(more.value);
    for (const n of names) if (rows.children.length < MAX_ITEMS) rows.append(make({ id: newId(), name: n }));
    more.value = '';
    check();
  };
  more.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addMore(); } });
  more.addEventListener('blur', addMore);
  const readItems = () => [...rows.children].map((r) => r._get()).filter(Boolean);

  let check = () => {};
  const save = h('button.pill.is-save', t ? 'Fertig' : 'Anlegen');
  const d = openSheet({
    title: t ? 'Bearbeiten' : 'Neue Aufgabe',
    cls: '.is-high',
    right: save,
    build(body) {
      const pic = h('button.edit-pic', { 'aria-label': 'Bild ändern', onclick: () => findPicture(id, name.value.trim() || 'Produkt') });
      const paintPic = () => {
        const like = { id, name: name.value || ' ', food: kind === 'food', icon: t?.icon };
        pic.replaceChildren(visual(id, name.value.trim() ? standIn(like) : 'search', { icon: habitIcon(like) }), h('span', 'Bild'));
        [...rows.children].forEach((r) => r._paint());
      };
      const kinds = segmented(KINDS, kind, (v) => { kind = v; touched = true; paint(); }, 'Art');
      const often = segmented([['day', 'Jeden Tag'], ['week', 'Pro Woche']], week ? 'week' : 'day', (v) => { week = v === 'week' ? week || 4 : 0; touched = true; paint(); }, 'Wie oft');
      const times = stepper(week || 4, 1, 7, (v) => { week = v; });
      const timesRow = h('div.field', h('span', 'Wie oft'), h('span.field-end', times.el, h('em', '× pro Woche')));
      const parts = {
        check: h('div', h('div.fields', h('div.field.is-plain', often.el), timesRow, h('div.field', h('span', 'Menge'), dose.el))),
        list: h('div', rows, h('label.field.is-more', more)),
        amount: h('div', h('div.fields', field('Ziel am Tag', target), field('Einheit', unit), field('Auf einmal', step), field('Name dafür', label))),
        food: h('div', h('div.fields', field('Protein am Tag', protein, 'g'), field('Kalorien am Tag', kcal, 'kcal'))),
      };
      const paint = () => {
        for (const [k, el] of Object.entries(parts)) el.hidden = k !== kind;
        timesRow.hidden = !week;
        check();
      };
      check = () => {
        const ok = name.value.trim() && (kind !== 'list' || readItems().length || splitNames(more.value).length)
          && (kind !== 'amount' || (parseNum(target.value) > 0 && parseNum(step.value) > 0))
          && (kind !== 'food' || parseNum(protein.value) > 0);
        save.disabled = !ok;
      };
      name.addEventListener('input', () => {
        if (!touched) {
          const s = suggest(name.value);
          kind = s.kind;
          week = s.week ?? 0;
          if (week) times.set(week);
          if (s.target) { target.value = num(s.target); unit.value = s.unit; step.value = num(s.step); label.value = s.label ?? ''; }
          kinds.set(kind);
          often.set(week ? 'week' : 'day');
          paint();
        }
        paintPic();
        check();
      });
      [target, unit, step, label, protein, kcal].forEach((x) => x.addEventListener('input', () => { touched = true; check(); }));
      more.addEventListener('input', () => check());
      save.addEventListener('click', () => { addMore(); store(); });
      body.append(
        h('div.edit-head', pic, h('label.edit-name', name)),
        kinds.el,
        parts.check, parts.list, parts.amount, parts.food,
        t ? sureButton('Aufgabe löschen', 'Wirklich löschen?', () => { closeSheet(d); remove(t.id); }) : '',
      );
      paintPic();
      paint();
      return watch(paintPic);
    },
  });
  if (!t) name.focus({ preventScroll: true });

  function store() {
    check();
    if (save.disabled) return;
    const today = app.today;
    const x = t ?? { id, name: '', createdAt: today, log: {} };
    const was = t && kindOf(t);
    x.name = name.value.trim().slice(0, 60);
    if (was && was !== kind) for (const k of ['goal', 'amount', 'food', 'eaten', 'kcal', 'items', 'taken', 'dose', 'week']) delete x[k];
    if (kind === 'check') {
      const v = dose.get();
      if (v) x.dose = v; else delete x.dose;
      if (week) x.week = week; else delete x.week;
    } else if (kind === 'list') {
      setItems(x, readItems().slice(0, MAX_ITEMS), today);
    } else if (kind === 'amount') {
      x.goal = { target: Math.min(parseNum(target.value), 1e6), step: Math.min(parseNum(step.value), 1e6), unit: unit.value.trim().slice(0, 12), ...(label.value.trim() ? { label: label.value.trim().slice(0, 16) } : {}) };
      if (isWater(x) && /^l$/i.test(x.goal.unit)) x.goal.unit = 'l';
      setAmount(x, today, x.amount?.[today] ?? 0);
    } else {
      x.food = true;
      x.eaten ??= {};
      x.goal = { target: Math.min(parseNum(protein.value), 1000), step: 25, unit: 'g' };
      const k = parseNum(kcal.value);
      if (k > 0) x.kcal = Math.min(k, 20000); else delete x.kcal;
      setAmount(x, today, x.amount?.[today] ?? 0);
      if (!app.state.foods.length) app.state.foods = starters(newId);
    }
    if (!t) app.state.habits.push(x);
    closeSheet(d);
    feedback.check(1, 1);
    changed();
  }
}
