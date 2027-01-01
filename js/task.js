import { ICON, closePage, closeSheet, createBar, createNumber, createRing, createTide, createVessels, fit, h, num, openPage, openSheet, parseNum, play, rise } from './ui.js';
import { app, changed, habit, watch } from './state.js';
import { addDays, formatLong, weekdayIndex } from './dates.js';
import { canChange, isWeekly, progress, setAmount, weekCount, weekKeys } from './days.js';
import { UNITS, doseText, nextItem, setItem, takenOn, usualUnit } from './items.js';
import { bottles, isWater, standIn } from './products.js';
import { habitIcon } from './icons.js';
import { picture } from './pictures.js';
import { toneOf, unitText, visual, visualKey, withUnit, keyed } from './view.js';
import { celebrate, tick, todayScore } from './today.js';
import { editTask } from './edit.js';
import { findPicture } from './picture-sheet.js';
import { buildFood } from './food-page.js';
import { feedback } from './sound.js';
import { numberInput, numberPad, startNumber } from './keyboard.js';

// ── The page of a task ────────────────────────────────────────────────────

export function openTask(t, key) {
  const build = t.food ? buildFood : t.items ? buildList : t.goal ? buildAmount : buildCheck;
  return openPage({
    title: t.name,
    action: key === app.today ? { label: `${t.name} bearbeiten`, run: () => editTask(habit(t.id)) } : null,
    build(body, page) {
      page.el.dataset.tone = toneOf(t);
      if (key !== app.today) body.append(h('p.page-day', key === addDays(app.today, -1) ? 'Gestern' : formatLong(key)));
      const kind = (x) => [x.food, Boolean(x.items), Boolean(x.goal), isWeekly(x), x.goal?.unit].join();
      const was = kind(t);
      const paint = build(body, () => habit(t.id), key, page);
      paint(false);
      const off = watch(() => {
        const now = habit(t.id);
        // gone, or something else now: this page no longer fits
        if (!now) return closePage(page);
        if (kind(now) !== was) { closePage(page); return; }
        page.setTitle(now.name);
        paint(true);
      });
      return off;
    },
  });
}

const takenWord = (t) => (t.items ? (/supp|vitamin|medik|tablett|kapsel/i.test(t.name) || t.items.some((i) => i.dose)) : Boolean(t.dose) || standIn(t) === 'search') ? 'Genommen' : 'Erledigt';

// the large picture in the middle
function hero(id, name, kind, icon) {
  const el = visual(id, kind, { icon, name, onfind: () => findPicture(id, name) });
  el.classList.add('hero');
  if (el.classList.contains('is-find')) el.append(h('span', 'Bild suchen'));
  return el;
}

// ── Once a day, or so many times a week ───────────────────────────────────

function buildCheck(body, get, key) {
  const stage = h('div.stage');
  const name = h('h2.big-name');
  const dose = h('p.big-sub');
  const button = h('button.big-btn');
  const week = h('div.week');
  body.append(stage, name, dose, week, h('div.page-foot', button));
  let shown = '';
  const days = weekKeys(key).map((k) => {
    const ring = createRing('amber');
    const b = h('button.week-day', h('span', ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][weekdayIndex(k)]), ring.el);
    b.addEventListener('click', () => { const t = get(); tick(t, k, !t.log[k]); });
    week.append(b);
    return { k, b, ring };
  });
  button.addEventListener('click', () => { const t = get(); tick(t, key, !t.log[key]); });
  return (animate) => {
    const t = get();
    const k = visualKey(t.id, standIn(t));
    if (k !== shown) { shown = k; stage.replaceChildren(hero(t.id, t.name, standIn(t), habitIcon(t))); }
    name.textContent = t.name;
    const weekly = isWeekly(t);
    dose.textContent = weekly ? `${weekCount(t, key)} von ${t.week} diese Woche` : doseText(t.dose);
    dose.hidden = !dose.textContent;
    week.hidden = !weekly;
    if (weekly) for (const d of days) {
      d.ring.set(t.log[d.k] ? 1 : 0, animate);
      d.b.disabled = !canChange(t, d.k, app.today);
      d.b.classList.toggle('is-now', d.k === app.today);
      d.b.setAttribute('aria-label', `${formatLong(d.k)}${t.log[d.k] ? ', erledigt' : ''}`);
    }
    const on = t.log[key] === true;
    button.classList.toggle('is-on', on);
    button.replaceChildren(...(on ? [h('span.btn-check', { html: ICON.check })] : []), on ? 'Erledigt' : weekly ? 'Heute erledigt' : takenWord(t));
    button.setAttribute('aria-pressed', on);
  };
}

// ── A list, one after the other ───────────────────────────────────────────

function buildList(body, get, key) {
  const stage = h('div.stage');
  const name = h('h2.big-name');
  const dose = h('button.big-sub.is-dose', { onclick: () => { const it = nextItem(get(), key); if (it) doseSheet(it.name, () => get().items.find((x) => x.id === it.id)); } });
  const button = h('button.big-btn');
  const list = h('div.rows.is-small');
  body.append(stage, name, dose, h('div.page-act', button), list);
  let shown = null;
  let seen = '';

  const set = (id, on) => {
    const before = todayScore();
    setItem(get(), key, id, on);
    changed();
    if (!on) return feedback.uncheck();
    const t = get();
    if (!celebrate(before)) feedback.check(takenOn(t, key).length, t.items.length);
  };
  button.addEventListener('click', () => {
    const it = nextItem(get(), key);
    if (it) set(it.id, true);
    else closePage();
  });

  const paintRows = keyed(list, (it) => {
    const slot = h('span.row-pic');
    const label = h('b');
    const amount = h('em');
    const ring = createRing('green');
    const el = h('div.row.is-pick', { role: 'button', tabIndex: 0 }, slot, label, amount, ring.el);
    const toggle = () => set(it.id, !takenOn(get(), key).includes(it.id));
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(); } });
    let pic = '';
    let first = true;
    return {
      el,
      update(x) {
        const k = visualKey(x.id);
        if (k !== pic) { pic = k; slot.replaceChildren(visual(x.id, 'search', { name: x.name, onfind: () => findPicture(x.id, x.name) })); }
        const on = takenOn(get(), key).includes(x.id);
        label.textContent = x.name;
        amount.textContent = doseText(x.dose);
        ring.set(on ? 1 : 0, !first);
        el.classList.toggle('is-done', on);
        el.setAttribute('aria-pressed', on);
        first = false;
      },
    };
  });

  return (animate) => {
    const t = get();
    const got = new Set(takenOn(t, key));
    const it = nextItem(t, key);
    const k = it ? it.id + visualKey(it.id) : 'done';
    if (k !== seen) {
      const other = shown !== (it?.id ?? 'done');
      seen = k;
      shown = it?.id ?? 'done';
      const old = [...stage.children];
      const next = it ? hero(it.id, it.name, 'search') : doneMark(animate);
      stage.append(next);
      if (animate && other && old.length) {
        // taken: it goes up and away, the next one comes from below
        old.forEach((o) => {
          const a = play(o, [{ opacity: 1, translate: '0 0', scale: 1 }, { opacity: 0, translate: '0 -90px', scale: 0.7 }], 0.4, 0, { fill: 'forwards' });
          if (a) a.onfinish = () => o.remove();
          else o.remove();
        });
        play(next, [{ opacity: 0, translate: '0 70px', scale: 0.8 }, { opacity: 1, translate: '0 0', scale: 1 }], 0.6, 0.28, { delay: 90 });
        play(name, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], 0.45, 0.1, { delay: 120 });
      } else old.forEach((o) => o.remove());
    }
    name.textContent = it?.name ?? 'Alles genommen';
    if (!it && takenWord(t) === 'Erledigt') name.textContent = 'Alles erledigt';
    dose.textContent = it ? doseText(it.dose) || 'Menge' : '';
    dose.hidden = !it;
    dose.setAttribute('aria-label', `Menge ändern: ${dose.textContent}`);
    button.textContent = it ? takenWord(t) : 'Fertig';
    paintRows([...t.items.filter((x) => !got.has(x.id) && x !== it), ...t.items.filter((x) => got.has(x.id))], { animate });
  };
}

function doneMark(animate) {
  const ring = createRing('green');
  ring.el.classList.add('is-huge');
  if (animate) requestAnimationFrame(() => ring.set(1)); else ring.set(1, false);
  return h('div.hero.is-mark', ring.el);
}

// ── An amount: water, pages, minutes ──────────────────────────────────────

function buildAmount(body, get, key, page) {
  const water = isWater(get());
  const big = h('b');
  const unit = h('i');
  const of = h('p.big-sub');
  const stage = h('div.stage.is-tall');
  const button = h('button.big-btn');
  const other = h('button.text-btn', { onclick: () => otherAmount(get, key, add) }, 'Andere Menge');
  const number = createNumber(big, (v) => num(v, get().goal.target < 20 ? 1 : 0));
  const text = h('div.big-number', big, unit);
  const bar = water ? null : createBar(toneOf(get()));
  body.classList.add('is-amount');
  body.append(stage, text, of, bar?.el ?? '', h('div.page-foot', button, other));
  let gauge = null;
  let seen = '';

  function add(n, from) {
    const t = get();
    const before = todayScore();
    const had = t.log[key] === true;
    setAmount(t, key, (t.amount?.[key] ?? 0) + n);
    changed();
    if (n < 0) return feedback.uncheck();
    if (from) rise(text, `+${withUnit(n, t.goal.unit)}`, page.el.classList.contains('has-tide') ? 'white' : toneOf(t), { x: 0.84 });
    if (!had && t.log[key]) { if (!celebrate(before)) feedback.check(1, 1); } else feedback.fill(progress(t, key));
  }
  button.addEventListener('click', () => add(get().goal.step, button));

  return (animate) => {
    const t = get();
    const v = t.amount?.[key] ?? 0;
    const g = t.goal;
    const own = picture(t.id);
    const k = `${visualKey(t.id)}${bottles(t)}`;
    if (k !== seen) {
      seen = k;
      page.el.querySelector('.tide')?.remove();
      gauge = own?.isCut ? createVessels(own.url, bottles(t)) : water ? createTide() : null;
      page.el.classList.toggle('has-tide', Boolean(water && !own?.isCut));
      if (gauge && water && !own?.isCut) { page.el.prepend(gauge.el); stage.replaceChildren(); } else stage.replaceChildren(gauge?.el ?? hero(t.id, t.name, standIn(t), habitIcon(t)));
      stage.hidden = !stage.children.length;
      if (animate) gauge?.set(0, false);
    }
    gauge?.set(v / g.target, animate);
    bar?.set(v / g.target, { animate });
    number.set(v, animate);
    unit.textContent = unitText(g.unit);
    of.textContent = t.log[key] ? 'Geschafft' : `von ${withUnit(g.target, g.unit)}`;
    button.replaceChildren(...(water ? [h('span.btn-glass', { html: ICON.glass })] : []), water || g.label ? `${g.label || 'Glas'} ${withUnit(g.step, g.unit)}` : `+${withUnit(g.step, g.unit)}`);
  };
}

// how much of it: a tap on "5 g" changes it
function doseSheet(name, get) {
  const was = get()?.dose;
  const input = numberInput({ value: was ? num(was.n).replace(/\./g, '') : '', placeholder: '0', 'aria-label': 'Menge' });
  const unit = h('select', { 'aria-label': 'Einheit' }, UNITS.map((u) => h('option', { value: u }, u)));
  unit.value = was?.unit ?? usualUnit(name);
  const d = openSheet({
    title: name,
    build(body) {
      const save = h('button.big-btn', 'Sichern');
      save.type = 'submit';
      body.append(h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const n = parseNum(input.value);
          const it = get();
          if (!(n > 0)) { play(input.parentElement, [{ translate: '-9px 0' }, { translate: '0 0' }], 0.3, 0.7); return; }
          closeSheet(d);
          if (!it) return;
          it.dose = { n: Math.min(n, 1e6), unit: unit.value };
          feedback.soft();
          changed();
        },
      }, h('div.big-input.is-dose', input, unit), numberPad(input), save));
    },
  });
  fit(input);
  input.addEventListener('input', () => fit(input));
  startNumber(input);
}

function otherAmount(get, key, add) {
  const t = get();
  const input = numberInput({ placeholder: num(t.goal.step), 'aria-label': 'Menge' });
  const d = openSheet({
    title: 'Andere Menge',
    build(body) {
      const go = (sign) => {
        const n = parseNum(input.value);
        if (!(n > 0)) { startNumber(input); play(input.parentElement, [{ translate: '-9px 0' }, { translate: '0 0' }], 0.3, 0.7); return; }
        closeSheet(d);
        add(sign * Math.min(n, 1e5));
      };
      const form = h('form', { onsubmit: (e) => { e.preventDefault(); go(1); } },
        h('label.big-input', input, h('span', unitText(t.goal.unit))),
        numberPad(input),
        h('button.big-btn', { type: 'submit' }, 'Hinzufügen'),
        h('button.text-btn', { onclick: () => go(-1) }, 'Abziehen'));
      form.querySelector('.big-btn').type = 'submit';
      body.append(form);
    },
  });
  fit(input);
  input.addEventListener('input', () => fit(input));
  startNumber(input);
}
