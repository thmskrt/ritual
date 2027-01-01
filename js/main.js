import { todayKey, addDays, formatLong, formatShort, memberSince, msUntilMidnight, weekdayIndex, monthShort, monthName } from './dates.js';
import { TIERS, tierIndex, tierProgress } from './tiers.js';
import { habitStreak, cardStreak, canToggle, bestRun, totalDone, habitDoneFn, dayCompleteFn, firstDayOf } from './streak.js';
import { load, save, blankState, sanitize, clear, newId } from './store.js';
import { createCard, TEXTURES, rosetteURL, requestMotion } from './card.js';
import { setOdometer } from './odometer.js';
import { feedback, configureFeedback } from './sound.js';
import { Spring, MOTION, springEasing } from './spring.js';
import { emblemHTML } from './emblem.js';
import { ICONS, ICON_IDS, iconSVG, guessIcon, habitIcon } from './icons.js';
import { MAX_ITEMS, SUPPLEMENTS, seedLists, setItem, setItems, setTaken, splitNames, takenOn } from './items.js';
import { clearPictures, exportPictures, importPictures, keepOnly, loadPictures, picture, removePicture, savePicture } from './pictures.js';
import { searchTerm, searchURL } from './products.js';
import { createStage, thumb } from './stage.js';
import { fromClipboard, prepare } from './cutout.js';

const $ = (sel, root = document) => root.querySelector(sel);
const root = document.documentElement;
root.style.setProperty('--tex-matte', TEXTURES.matte);
root.style.setProperty('--tex-brushed', TEXTURES.brushed);

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const PI = Math.PI;
const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion.matches ? Math.min(ms, 30) : ms));

// Restart a one-shot CSS animation by re-adding its class, and take the class
// off again once it has played so a later re-render cannot replay it.
function replay(el, cls, ms) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el[`_${cls}`]);
  el[`_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
}

function countUp(el, to) {
  if (reduceMotion.matches || to <= 0) {
    el.textContent = String(to);
    return;
  }
  el.textContent = '0';
  new Spring(0, {
    ...MOTION.slow,
    precision: 0.3,
    onUpdate: (v) => { el.textContent = String(Math.round(v)); },
  }).to(to);
}

// ── Physics ───────────────────────────────────────────────────────────────
// Everything that moves runs on springs (js/spring.js), tuned in fractions
// of π (MOTION). Motion follows the principles of fluid interfaces: it
// answers the finger at once, can be interrupted at any point, carries its
// velocity into the next move, and settles without fuss. Frequent actions
// move little; only rare events move much.

// Pressable controls sink under the finger and rise again when released.
const PRESSABLE = '.seal, .btn, .btn-quiet, .pick, .catchup, .add, .icon-btn, .status, .toggle, .ladder li, .week, .icon-opt, .seg-opt, .stepper, .pd-mini, .pd-pic, .li-btn';
const pressDepth = (el) => (el.matches('.seal') ? 0.92 : el.matches('.status, .week, .add, .ladder li, .toggle') ? 0.985 : 0.96);

function pressSpring(el) {
  if (!el._press) {
    el._press = new Spring(1, {
      ...MOTION.soft,
      precision: 0.0005,
      onUpdate: (v) => { el.style.scale = Math.abs(v - 1) < 0.0005 ? '' : v.toFixed(4); },
    });
  }
  return el._press;
}

let pressed = null;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(PRESSABLE);
  if (!el || el.disabled) return;
  pressed = el;
  // contact is immediate: a quick spring with no overshoot
  pressSpring(el).config(MOTION.quick.response * 0.5, 0).to(pressDepth(el));
}, { passive: true });
const unpress = () => {
  if (!pressed) return;
  pressSpring(pressed).config(MOTION.soft.response, MOTION.soft.bounce).to(1);
  pressed = null;
};
document.addEventListener('pointerup', unpress, { passive: true });
document.addEventListener('pointercancel', unpress, { passive: true });

function clockText(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(t / 3600))}:${two(Math.floor((t % 3600) / 60))}:${two(t % 60)}`;
}

let state = load();
let today = todayKey();
let mainCard = null;
let openHabitId = null;
let ceremonyBusy = false;

// ── Language ──────────────────────────────────────────────────────────────

const days = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
// dative: "seit 3 Tagen", "Serie von 4 Tagen"
const daysDat = (n) => `${n} ${n === 1 ? 'Tag' : 'Tagen'}`;
// amounts in German: 0,3 · 2 · 10.000
const num = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
// reads 0,3 and 0.3 alike, and 10.000 as ten thousand
function parseNum(text) {
  let t = String(text).trim().replace(/\s/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const v = Number(t);
  return t && Number.isFinite(v) ? v : NaN;
}
const withUnit = (n, unit) => (unit ? `${num(n)} ${unit}` : num(n));

function greeting() {
  const h = new Date().getHours();
  const part = h >= 5 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 ? 'Guten Tag' : 'Guten Abend';
  return state.profile.name ? `${part}, ${state.profile.name}.` : `${part}.`;
}

// ── State ─────────────────────────────────────────────────────────────────

function snapshot() {
  const card = cardStreak(state.habits, today, state.profile.streakFrom);
  const habits = {};
  for (const h of state.habits) {
    const s = habitStreak(h, today, state.profile.streakFrom);
    habits[h.id] = { ...s, tier: tierIndex(s.count) };
  }
  return { card: { ...card, tier: tierIndex(card.count) }, habits };
}

function persist() {
  save(state);
}

// pictures go with the ritual or the list entry they belong to
function tidyPictures() {
  keepOnly(new Set(state.habits.flatMap((h) => [h.id, ...(h.items ?? []).map((it) => it.id)])));
}

// Bring the "already celebrated" markers in line with reality. Runs when a
// streak may have broken (new day, deletion, import), so that climbing back
// up earns the ceremony again.
function reconcile() {
  const snap = snapshot();
  state.ack.card = snap.card.tier;
  const ids = new Set(state.habits.map((h) => h.id));
  for (const h of state.habits) state.ack.habits[h.id] = snap.habits[h.id].tier;
  for (const id of Object.keys(state.ack.habits)) if (!ids.has(id)) delete state.ack.habits[id];
}

// ── Main view ─────────────────────────────────────────────────────────────

function render() {
  if (!mainCard) return;
  const snap = snapshot();
  const tier = TIERS[snap.card.tier];
  root.style.setProperty('--accent', tier.ink);
  root.style.setProperty('--tint', tier.base[0]);

  $('#week').setAttribute('aria-label', `${formatLong(today)}. Diese Woche, Bilanz öffnen`);
  // the greeting fades in whenever it changes (on arrival, and when the time
  // of day turns)
  const g = $('#greeting');
  const text = greeting();
  if (g.textContent !== text) {
    g.textContent = text;
    replay(g, 'is-in', 2600);
  }

  mainCard.update({
    tier: snap.card.tier,
    name: state.profile.name,
    since: memberSince(state.profile.since),
    streak: snap.card.count,
  });

  renderStatus(snap);
  renderRisk(snap);
  renderList(snap);
}

// The way to the next card, as a bar of days (or weeks, on the long
// stretches) that shades from the colour of the card you hold into the
// colour of the next one.
function renderStatus(snap) {
  const c = snap.card;
  const p = tierProgress(c.count);
  const cur = TIERS[p.idx];
  const next = p.next === null ? null : TIERS[p.next];
  const btn = $('#open-status');
  const to = next ?? cur;
  btn.style.setProperty('--now-ink', cur.ink);
  btn.style.setProperty('--next-ink', to.ink);
  btn.classList.toggle('is-close', !!next && p.remaining <= 3);
  $('#status-left').hidden = !next;
  const nextEl = $('#status-next');
  if (nextEl.dataset.tier !== String(TIERS.indexOf(to))) {
    nextEl.dataset.tier = TIERS.indexOf(to);
    nextEl.innerHTML = emblemHTML(TIERS.indexOf(to));
    $('#status-name').textContent = to.name;
  }

  const bar = $('#status-bar');
  let segs;
  let fill;
  if (!next) {
    $('#status-left').textContent = '';
    $('#status-unit').textContent = 'Höchste Stufe:';
    segs = 12;
    fill = () => 1;
  } else {
    // reads as one sentence: "5 Tage bis Turmalin"
    const todayWill = p.remaining === 1 && !c.todayDone && !c.yesterdayOpen && state.habits.length > 0;
    $('#status-left').hidden = todayWill;
    setOdometer($('#status-left'), p.remaining, 1);
    $('#status-unit').textContent = todayWill ? 'Noch heute:' : p.remaining === 1 ? 'Tag bis' : 'Tage bis';
    const span = next.days - cur.days;
    const done = c.count - cur.days;
    segs = span <= 16 ? span : Math.ceil(span / 7);
    const per = span / segs;
    fill = (i) => Math.max(0, Math.min(1, (done - i * per) / per));
  }
  // the first segment is the tier already held, lit from the start
  if (bar.children.length !== segs + 1) {
    bar.innerHTML = '<i class="is-tier"></i>' + '<i></i>'.repeat(segs);
    bar.classList.toggle('is-weeks', segs > 16 || (!!next && next.days - cur.days > 16));
  }
  [...bar.children].forEach((el, j) => {
    const i = j - 1;
    el.style.setProperty('--i', j);
    el.style.setProperty('--mix', i < 0 ? '0%' : `${Math.round((segs > 1 ? i / (segs - 1) : 1) * 100)}%`);
    el.style.setProperty('--f', (i < 0 ? 1 : fill(i)).toFixed(3));
  });
  btn.setAttribute('aria-label', next
    ? `Nächste Stufe ${next.name}, noch ${days(p.remaining)}, ${c.count} von ${next.days} Tagen. Alle Stufen ansehen`
    : `Höchste Stufe ${cur.name}. Alle Stufen ansehen`);
}

function renderRisk(snap) {
  const el = $('#risk');
  const c = snap.card;
  if (c.atRisk) {
    el.hidden = false;
    el.innerHTML = '<span class="label risk-title">Gestern offen</span><b class="risk-clock" data-clock></b><span class="risk-text"></span>';
    $('.risk-text', el).textContent = `Tragen Sie unten nach, was fehlt. Sonst beginnt Ihre Serie von ${daysDat(c.count)} um Mitternacht neu.`;
    tickClocks();
  } else {
    el.hidden = true;
    el.textContent = '';
  }
}

const CHECK_SVG = '<svg class="chk" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg>';
// the ring of an amount: a faint track and the part already reached
const RING_SVG = '<svg class="seal-ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="track" cx="24" cy="24" r="22.4"/><circle class="fill" cx="24" cy="24" r="22.4" pathLength="1"/></svg>';

function createRow(h) {
  const li = document.createElement('li');
  li.className = 'ritual';
  li.dataset.id = h.id;
  // left: what is due today. Right: the run and the rank it has earned.
  // The first button lies under all of it, so the whole row opens the ritual.
  li.innerHTML = `
    <button class="ritual-main" type="button" data-action="open"></button>
    <span class="ritual-icon" aria-hidden="true"></span>
    <div class="ritual-line" aria-hidden="true">
      <span class="ritual-name"></span>
      <span class="ritual-streak"></span>
    </div>
    <div class="ritual-line ritual-sub" aria-hidden="true">
      <span class="notches">${'<i class="notch"></i>'.repeat(7)}</span>
      <span class="ritual-amount" hidden><b></b><span class="of"></span><span class="unit"></span></span>
      <span class="ritual-tier"></span>
    </div>
    <button class="seal" type="button" data-action="toggle" aria-pressed="false">${RING_SVG}${CHECK_SVG}<span class="seal-step" aria-hidden="true"><b></b></span></button>
    <button class="catchup" type="button" data-action="catchup" hidden></button>`;
  return li;
}

function updateRow(li, h, s, cardAtRisk) {
  const yesterday = addDays(today, -1);
  const t = TIERS[s.tier];
  li.style.setProperty('--hink', t.ink);
  li.style.setProperty('--ta', t.base[0]);
  li.style.setProperty('--tb', t.base[1]);
  li.dataset.tier = s.tier;
  li.classList.toggle('is-done', s.todayDone);

  $('.ritual-name', li).textContent = h.name;
  $('.ritual-main', li).setAttribute('aria-label', `${h.name}: ${days(s.count)} in Folge, ${t.name}. Details öffnen`);
  setOdometer($('.ritual-streak', li), s.count, 1);

  const icon = habitIcon(h);
  const ic = $('.ritual-icon', li);
  const th = thumb(h, today);
  const icKey = th ? th.key : icon;
  if (ic.dataset.icon !== icKey) {
    ic.dataset.icon = icKey;
    ic.classList.toggle('is-product', Boolean(th));
    if (th) ic.replaceChildren(th.node());
    else ic.innerHTML = iconSVG(icon);
  }

  const seal = $('.seal', li);
  seal.setAttribute('aria-pressed', String(s.todayDone));
  seal.setAttribute('aria-label', `${h.name} heute erledigt`);

  // an amount to reach: the seal adds a step and fills as a ring
  const amt = $('.ritual-amount', li);
  li.classList.toggle('is-amount', Boolean(h.goal || h.items));
  amt.hidden = !h.goal;
  if (h.goal) {
    const a = h.amount[today] ?? 0;
    const unit = h.goal.unit;
    amountMotion(li, h).to(a);
    // figures from 1.000 up are set smaller, so target and unit keep their room
    amt.classList.toggle('is-long', h.goal.target >= 1000);
    $('.of', amt).textContent = `/ ${num(h.goal.target)}`;
    // "Schritte 4.000 / 10.000 Schritte" says it twice
    $('.unit', amt).textContent = unit.toLowerCase() === h.name.trim().toLowerCase() ? '' : unit;
    // the step alone, bold, shrunk until it fits inside the ring
    const stepText = `+${num(h.goal.step).replaceAll('.', '')}`;
    const stepEl = $('.seal-step b', li);
    stepEl.textContent = stepText;
    stepEl.style.fontSize = `${Math.max(9, Math.min(15, 33 / (stepText.length * 0.6))).toFixed(1)}px`;
    ringMotion(li).to(Math.min(1, a / h.goal.target));
    seal.setAttribute('aria-label', `${h.name}: ${withUnit(h.goal.step, h.goal.unit)} hinzufügen, heute ${withUnit(a, h.goal.unit)} von ${withUnit(h.goal.target, h.goal.unit)}`);
  }

  // a list: the seal shows how far it is and opens the page
  if (h.items) {
    const n = takenOn(h, today).length;
    const stepEl = $('.seal-step b', li);
    stepEl.textContent = `${n}/${h.items.length}`;
    stepEl.style.fontSize = h.items.length > 9 ? '12px' : '15px';
    ringMotion(li).to(n / h.items.length);
    seal.setAttribute('aria-label', `${h.name}: ${n} von ${h.items.length} genommen. Öffnen`);
  }

  const tierEl = $('.ritual-tier', li);
  if (tierEl.dataset.tier !== String(s.tier)) {
    tierEl.dataset.tier = s.tier;
    tierEl.textContent = t.name;
  }

  li.querySelectorAll('.notch').forEach((n, i) => {
    const key = addDays(today, i - 6);
    const done = h.log[key] === true;
    n.className = 'notch';
    if (key < h.createdAt) n.classList.add('void');
    else if (done) n.classList.add('on');
    else if (key === yesterday) n.classList.add('open');
    if (key === today) n.classList.add('is-today');
  });

  const cu = $('.catchup', li);
  const canCatch = s.yesterdayOpen && canToggle(h, yesterday, today);
  cu.hidden = !canCatch;
  if (canCatch) {
    cu.classList.toggle('is-risk', s.atRisk);
    // the card's own countdown is enough; without one the row carries it
    cu.innerHTML = cardAtRisk ? 'Gestern nachtragen' : 'Gestern nachtragen <small>noch <span data-clock></span></small>';
    cu.setAttribute('aria-label', `${h.name}: gestern als erledigt nachtragen`);
  }
}

function renderList(snap) {
  const list = $('#rituals');
  const rows = new Map([...list.children].map((li) => [li.dataset.id, li]));
  state.habits.forEach((h, i) => {
    let li = rows.get(h.id);
    if (!li) li = createRow(h);
    rows.delete(h.id);
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null);
    li.style.setProperty('--i', i);
    updateRow(li, h, snap.habits[h.id], snap.card.atRisk);
  });
  rows.forEach((li) => li.remove());

  $('#empty').hidden = state.habits.length > 0;
  const done = state.habits.filter((h) => snap.habits[h.id].todayDone).length;
  $('#today-count').hidden = !state.habits.length;
  setOdometer($('#today-done'), done, 1);
  $('#today-total').textContent = state.habits.length;
  renderWeek();
  tickClocks();
}

// the week so far: one ring per day, drawn as far as that day was kept
function renderWeek() {
  const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const week = $('#week');
  week.hidden = !state.habits.length;
  const monday = addDays(today, -weekdayIndex(today));
  if (week.dataset.monday !== monday) {
    week.dataset.monday = monday;
    week.innerHTML = WD.map((d, i) => `<span class="wk"><small>${d}</small><i class="day" style="--i:${i}"><b>${Number(addDays(monday, i).slice(8))}</b></i></span>`).join('');
  }
  week.querySelectorAll('.wk').forEach((el, i) => {
    const key = addDays(monday, i);
    const sc = key > today ? null : dayScore(key);
    const ring = el.querySelector('.day');
    el.classList.toggle('is-today', key === today);
    ring.classList.toggle('is-today', key === today);
    ring.classList.toggle('is-future', key > today);
    ring.classList.toggle('is-full', sc === 1);
    const p = (sc ?? 0).toFixed(3);
    if (ring.style.getPropertyValue('--p') !== p) requestAnimationFrame(() => ring.style.setProperty('--p', p));
  });
}

// Countdowns to midnight, wherever a streak is about to fall.
function tickClocks() {
  const clocks = document.querySelectorAll('[data-clock]');
  if (!clocks.length) return;
  const ms = msUntilMidnight();
  const text = clockText(ms);
  clocks.forEach((el) => {
    el.textContent = text;
    el.closest('.risk, .catchup')?.classList.toggle('is-critical', ms < 3_600_000);
  });
}

setInterval(() => {
  if (todayKey() !== today) checkDay();
  else tickClocks();
}, 1000);

// ── Checking off ──────────────────────────────────────────────────────────

let noteTimer = 0;
function showNote(text) {
  const el = $('#note');
  el.textContent = text;
  el.classList.add('is-on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => el.classList.remove('is-on'), 4600);
}

// An amount for a day; the day counts once the target is reached.
function setAmount(h, key, value) {
  const v = Math.max(0, Math.round(value * 1000) / 1000);
  h.amount ??= {};
  if (v > 0) h.amount[key] = v;
  else delete h.amount[key];
  if (v >= h.goal.target) h.log[key] = true;
  else delete h.log[key];
}

function toggle(id, key) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  if (h.goal) {
    // a tap adds one step; catching up on yesterday fills it to the target
    const cur = h.amount?.[key] ?? 0;
    const next = key === today ? cur + h.goal.step : Math.max(cur, h.goal.target);
    change(id, key, () => setAmount(h, key, next));
    return;
  }
  if (h.items) {
    // the seal of a list leads to its products; catching up takes them all
    if (key === today) openHabit(id);
    else change(id, key, () => setTaken(h, key, h.items.map((it) => it.id)));
    return;
  }
  change(id, key, () => {
    if (h.log[key] === true) delete h.log[key];
    else h.log[key] = true;
  });
}

function change(id, key, mutate) {
  const h = state.habits.find((x) => x.id === id);
  if (!h || !canToggle(h, key, today) || ceremonyBusy) return;

  const before = snapshot();
  const wasDone = h.log[key] === true;
  const amountBefore = h.amount?.[key] ?? 0;
  const takenBefore = h.items ? takenOn(h, key).length : 0;
  mutate();
  const nowDone = h.log[key] === true;
  const amountAfter = h.amount?.[key] ?? 0;
  const after = snapshot();

  const queue = [];
  if (!wasDone && nowDone) {
    if (after.card.tier > state.ack.card) {
      queue.push({ kind: 'card', from: before.card.tier, to: after.card.tier, count: after.card.count });
      state.ack.card = after.card.tier;
    }
    const ah = after.habits[id];
    if (ah.tier > (state.ack.habits[id] ?? 0)) {
      queue.push({ kind: 'habit', id, from: before.habits[id].tier, to: ah.tier, count: ah.count });
      state.ack.habits[id] = ah.tier;
    }
  }
  persist();

  const li = $(`.ritual[data-id="${CSS.escape(id)}"]`);
  if (!wasDone && nowDone && li) fire(li, key === today);

  render();

  // an amount moved: the seal answers every step, the check sound takes
  // over on the step that completes the day
  const dir = amountAfter >= amountBefore ? 1 : -1;
  if (h.goal && li && key === today) step(li, h, dir, !wasDone && nowDone);

  if (wasDone && !nowDone) {
    feedback.uncheck();
    return;
  }
  if (wasDone === nowDone) {
    const taken = h.items ? takenOn(h, key).length : 0;
    if (taken > takenBefore) feedback.fill(taken / h.items.length, 1);
    else if (!h.goal || dir < 0) feedback.soft();
    return;
  }

  // every ritual of the day rings a step higher than the one before
  const due = state.habits.filter((x) => x.createdAt <= key);
  feedback.check(due.filter((x) => x.log[key] === true).length, due.length);

  const yesterday = addDays(today, -1);
  const cardRescued = key === yesterday && before.card.atRisk && !after.card.atRisk;
  const habitRescued = key === yesterday && before.habits[id].atRisk && !after.habits[id].atRisk;
  const dayDone = !before.card.todayDone && after.card.todayDone;
  const allDone = key === today && due.every((x) => x.log[key] === true);

  if (queue.length) {
    setTimeout(() => runCeremonies(queue), reduceMotion.matches ? 0 : 650);
  } else if (cardRescued) {
    setTimeout(() => {
      feedback.rescue();
      mainCard.impulse({ y: -90, lift: 0.05 });
      announce('Serie gerettet', days(after.card.count), `Serie gerettet. ${days(after.card.count)}.`);
    }, 260);
  } else if (dayDone || allDone) {
    // the day counts: the card rises a little towards you, tips its face to
    // the light and settles back. Once every ritual is done, the screen
    // glows as well.
    setTimeout(() => {
      const word = allDone ? 'Vollzählig' : 'Tag zählt';
      mainCard.impulse({ y: -120, rx: 36, lift: 0.07 });
      if (allDone) pulseScreen(TIERS[after.card.tier].ink);
      feedback.dayComplete();
      if (after.card.atRisk) announce(word, 'Gestern offen', `${word}. Gestern fehlt noch.`);
      else announce(word, `Tag ${after.card.count}`, `${word}. Tag ${after.card.count}.`);
    }, 160);
  } else {
    // each check lifts the card by a breath
    setTimeout(() => mainCard.impulse({ lift: 0.035 }), 90);
    if (habitRescued) {
      setTimeout(() => {
        feedback.rescue();
        showNote(`${h.name}: Serie gerettet.`);
      }, 220);
    }
  }
}

// A check: the seal is pressed home, the row takes on the tier's colour for
// a moment and the streak turns over.
function fire(li, isToday) {
  const origin = isToday ? $('.seal', li) : $('.catchup', li);
  if (origin && !reduceMotion.matches) {
    const o = origin.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    li.style.setProperty('--ox', `${o.left + o.width / 2 - r.left}px`);
    li.style.setProperty('--oy', `${o.top + o.height / 2 - r.top}px`);
  }
  replay(li, 'is-firing', 1400);
  if (isToday) {
    // the seal is pressed home and rises again with a trace of weight
    const sp = pressSpring($('.seal', li));
    sp.config(MOTION.soft.response, MOTION.soft.bounce);
    sp.value = Math.min(sp.value, 0.9);
    sp.to(1);
  }
  replay($('.ritual-streak', li), 'punch', 1200);
}

// ── Amounts in motion ─────────────────────────────────────────────────────
// The ring and the number each ride a spring. A tap does not just move them
// to the new value, it strikes them: the ring surges past and settles, and
// taps in quick succession build on each other's speed.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const decimalsOf = (n) => Math.min(2, (String(n).split('.')[1] ?? '').length);

function ringMotion(li) {
  if (!li._ring) {
    const fill = $('.seal-ring .fill', li);
    li._ring = new Spring(0, {
      response: MOTION.soft.response * 0.85,
      bounce: 0.24,
      precision: 0.0004,
      onUpdate: (v) => {
        fill.style.strokeDashoffset = (1 - clamp01(v)).toFixed(4);
        fill.style.opacity = v > 0.004 ? '' : '0';
      },
    });
    li._ring.set(0);
  }
  return li._ring;
}

function amountMotion(li, h) {
  const b = $('.ritual-amount b', li);
  li._places = Math.max(decimalsOf(h.goal.step), decimalsOf(h.goal.target));
  if (!li._num) {
    li._num = new Spring(h.amount[today] ?? 0, {
      ...MOTION.smooth,
      precision: 0.002,
      onUpdate: (v) => { b.textContent = num(Number(Math.max(0, v).toFixed(li._places))); },
    });
    li._num.set(h.amount[today] ?? 0);
  }
  return li._num;
}

// one tap: the seal pops, a wave leaves it, the added amount floats up, the
// ring is struck and a tone rises with the level
function step(li, h, dir = 1, completes = false) {
  const now = performance.now();
  li._combo = now - (li._lastTap ?? 0) < 680 ? (li._combo ?? 1) + 1 : 1;
  li._burst = li._combo > 1 ? (li._burst ?? 0) + h.goal.step : h.goal.step;
  li._lastTap = now;
  const combo = Math.min(li._combo, 6);
  const a = h.amount[today] ?? 0;
  const p = clamp01(a / h.goal.target);

  if (dir > 0 && !completes) feedback.fill(p, combo);
  if (reduceMotion.matches) return;

  const seal = $('.seal', li);
  const sp = pressSpring(seal);
  sp.config(MOTION.soft.response * 0.7, 0.32);
  sp.value = Math.min(sp.value, 0.9);
  sp.to(1, 2.4 + combo * 0.7);

  if (completes) {
    wave(seal, 2.5, 0.9);
    setTimeout(() => wave(seal, 3.3, 0.45), 110);
  }
  if (dir > 0) {
    ringMotion(li).kick(0.5 + combo * 0.22);
    wave(seal, 1.75 + combo * 0.08, 0.5);
    floatUp(li, seal, `+${withUnit(Number(li._burst.toFixed(li._places)), h.goal.unit)}`, combo);
  }

  const b = $('.ritual-amount b', li);
  const { easing, duration } = springEasing(MOTION.soft.response * 0.8, 0.3);
  b.animate([{ scale: 1 + 0.12 + combo * 0.03, color: '#fff' }, { scale: 1 }], { duration: duration * 1000, easing });
}

// a ring of light that leaves the seal
function wave(seal, to, alpha) {
  const w = document.createElement('i');
  w.className = 'seal-wave';
  seal.appendChild(w);
  const { easing, duration } = springEasing(MOTION.slow.response, 0);
  w.animate(
    [{ scale: 1, opacity: alpha }, { scale: to, opacity: 0 }],
    { duration: duration * 1000, easing },
  ).onfinish = () => w.remove();
}

// the amount added, rising from the seal; a quick run of taps sums up in one
function floatUp(li, seal, text, combo) {
  // drawn above the page, so the row does not clip it
  let f = li._float;
  if (!f || !f.isConnected) {
    f = document.createElement('span');
    f.className = 'float-add';
    f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f);
    li._float = f;
  }
  const s = seal.getBoundingClientRect();
  f.style.setProperty('--hink', li.style.getPropertyValue('--hink'));
  f.style.left = `${s.left + s.width / 2}px`;
  f.style.top = `${s.top - 4}px`;
  f.textContent = text;
  f.getAnimations().forEach((an) => an.cancel());
  const { easing, duration } = springEasing(MOTION.soft.response, 0.28);
  const lift = 18 + combo * 2;
  f.animate(
    [
      { translate: '-50% 6px', scale: 0.6, opacity: 0 },
      { translate: `-50% ${-lift}px`, scale: 1 + combo * 0.05, opacity: 1, offset: 0.35 },
      { translate: `-50% ${-lift - 6}px`, scale: 1, opacity: 1, offset: 0.75 },
      { translate: `-50% ${-lift - 10}px`, scale: 0.96, opacity: 0 },
    ],
    { duration: duration * 1000 * 1.6, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' },
  ).onfinish = () => { if (f.getAnimations().length <= 1) f.remove(); };
}

// Every ritual of the day kept: light swells in from the edges of the screen
// once and ebbs away.
function pulseScreen(ink) {
  if (reduceMotion.matches) return;
  const el = document.createElement('div');
  el.className = 'screen-pulse';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--glow', ink);
  document.body.appendChild(el);
  const { easing, duration } = springEasing(MOTION.slow.response, 0);
  el.animate(
    [{ opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, offset: 0.28 }, { opacity: 0, scale: 1 }],
    { duration: duration * 1000 * 1.5, easing },
  ).onfinish = () => el.remove();
}

// Good news goes where the eye is. With the card in view the card itself
// answers and the words go to screen readers only; otherwise they flash in
// the navigation bar, which is always on screen.
function announce(kicker, value, sentence) {
  const r = $('#card').getBoundingClientRect();
  const barBottom = $('.top').getBoundingClientRect().bottom;
  if (r.top + r.height * 0.6 > barBottom && r.top < innerHeight - r.height * 0.4) {
    showNote(sentence);
  } else {
    $('#flash-kicker').textContent = kicker;
    $('#flash-value').textContent = value;
    replay($('#top-flash'), 'is-on', 2800);
  }
}

// ── Ceremony ──────────────────────────────────────────────────────────────

async function runCeremonies(queue) {
  ceremonyBusy = true;
  // an open page would lie on top of it
  const open = [...document.querySelectorAll('dialog[open]')];
  open.forEach((d) => closeSheet(d));
  if (open.length) await wait(360);
  for (const c of queue) await ceremony(c);
  ceremonyBusy = false;
}

function ceremony(c) {
  return new Promise((resolve) => {
    const el = $('#ceremony');
    const to = TIERS[c.to];
    const habit = c.kind === 'habit' ? state.habits.find((h) => h.id === c.id) : null;

    el.style.setProperty('--cer-ink', to.ink);
    el.style.setProperty('--cer-base', to.base[0]);
    el.style.setProperty('--cer-base-b', to.base[1]);
    el.style.setProperty('--cer-rosette', `url("${rosetteURL(Math.max(1, to.rings), to.ink)}")`);

    const kicker = $('#cer-kicker');
    const object = $('#cer-object');
    const title = $('#cer-title');
    const sub = $('#cer-sub');
    const line = $('#cer-line');
    const ok = $('#cer-ok');

    kicker.textContent = habit ? 'Auszeichnung' : 'Status-Upgrade';
    title.textContent = to.name;
    sub.textContent = habit ? `${habit.name} · ${days(c.count)} in Folge` : `${days(c.count)} in Folge`;
    sub.className = 'label ceremony-sub';
    line.textContent = to.line;
    ok.textContent = habit ? 'Weiter' : 'Karte entgegennehmen';

    // one segment per tier above the first; the new one fills during the reveal
    const steps = $('#cer-steps');
    steps.innerHTML = TIERS.slice(1)
      .map((_, i) => `<i class="${i + 1 < c.to ? 'on' : i + 1 === c.to ? 'new' : ''}"></i>`)
      .join('');

    kicker.dataset.step = 1;
    object.dataset.step = 2;
    title.dataset.step = 3;
    steps.dataset.step = 4;
    sub.dataset.step = 5;
    line.dataset.step = 6;
    ok.dataset.step = 7;

    object.innerHTML = '<div></div>';
    const card = createCard(object.firstElementChild);
    const data = habit
      ? { name: habit.name, since: memberSince(habit.createdAt), sinceLabel: 'Seit' }
      : { name: state.profile.name, since: memberSince(state.profile.since) };
    card.update({ ...data, tier: Math.min(c.from, c.to - 1), streak: c.count });

    el.hidden = false;
    el.classList.remove('is-on', 'is-bang');
    void el.offsetWidth;
    el.classList.add('is-on');

    // The old card's edge charges up. Then it turns towards the light, and
    // as it catches it, it is the new card; the room fills with its colour.
    (async () => {
      await wait(Math.round(PI * 300));
      card.charge(1);
      feedback.tension(reduceMotion.matches ? 0 : 900);
      await wait(900);
      card.glance({
        angle: 20,
        lift: 0.05,
        onPeak: () => {
          card.update({ ...data, tier: c.to, streak: c.count });
          const r = object.getBoundingClientRect();
          el.style.setProperty('--fx', `${r.left + r.width / 2}px`);
          el.style.setProperty('--fy', `${r.top + r.height / 2}px`);
          el.classList.add('is-bang');
          feedback.upgrade();
        },
      });
      await wait(1400);
      feedback.stamp();
    })();

    const done = () => {
      ok.removeEventListener('click', done);
      document.removeEventListener('keydown', onKey);
      el.classList.remove('is-on');
      setTimeout(() => {
        el.hidden = true;
        object.innerHTML = '';
        resolve();
      }, reduceMotion.matches ? 0 : 600);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') done();
    };
    ok.addEventListener('click', done);
    document.addEventListener('keydown', onKey);
    setTimeout(() => ok.focus({ preventScroll: true }), reduceMotion.matches ? 0 : 3600);
  });
}

// ── Sheets ────────────────────────────────────────────────────────────────

// Sheets ride on a spring: they rise with a little give, follow the finger
// when pulled down, and leave with the speed they were thrown at.
const isPhone = () => matchMedia('(max-width: 699px)').matches;

function sheetSpring(d) {
  if (!d._spring) {
    d._spring = new Spring(0, {
      ...MOTION.smooth,
      precision: 0.3,
      onUpdate: (v) => {
        d.style.transform = Math.abs(v) < 0.3 ? '' : `translateY(${v.toFixed(1)}px)`;
        if (d._closeAt && v >= d._closeAt * 0.96) {
          d._closeAt = 0;
          d.close();
          d.classList.remove('is-closing');
        }
      },
    });
  }
  return d._spring;
}

// While a sheet is open the page beneath stays put. iOS scrolls the page
// behind a modal dialog whenever the sheet itself has nothing to scroll, so
// the body is pinned in place and released where it was.
let lockedY = null;
function lockPage() {
  if (lockedY !== null) return;
  lockedY = window.scrollY;
  const b = document.body.style;
  b.position = 'fixed';
  b.top = `${-lockedY}px`;
  b.left = '0';
  b.right = '0';
  b.width = '100%';
}
function unlockPage() {
  if (lockedY === null || document.querySelector('dialog[open]')) return;
  const y = lockedY;
  lockedY = null;
  const b = document.body.style;
  b.position = b.top = b.left = b.right = b.width = '';
  window.scrollTo(0, y);
}

function openSheet(id) {
  const d = document.getElementById(id);
  lockPage();
  const sp = sheetSpring(d);
  d._closeAt = 0;
  d.classList.remove('is-closing');
  if (!d.open) {
    d.showModal();
    sp.set(isPhone() ? d.offsetHeight : 48);
  }
  sp.config(MOTION.smooth.response * 0.75, 0).to(0);
  return d;
}

function closeSheet(d, velocity = 0) {
  if (!d.open || d._closeAt) return;
  const h = isPhone() ? d.offsetHeight : 48;
  d._closeAt = h;
  d.classList.add('is-closing');
  sheetSpring(d).config(MOTION.quick.response * 0.75, 0).to(h + 24, velocity);
}

function attachSheetDrag(d) {
  let startY = 0;
  let lastY = 0;
  let lastT = 0;
  let v = 0;
  let dy = 0;
  let armed = false;
  let dragging = false;

  d.addEventListener('touchstart', (e) => {
    armed = e.touches.length === 1 && d.scrollTop <= 0 && isPhone() && !d._closeAt;
    dragging = false;
    startY = lastY = e.touches[0].clientY;
    lastT = e.timeStamp;
    dy = 0;
    v = 0;
  }, { passive: true });

  d.addEventListener('touchmove', (e) => {
    if (!armed) return;
    const y = e.touches[0].clientY;
    if (!dragging) {
      if (y - startY > 6 && d.scrollTop <= 0) {
        dragging = true;
        startY = y;
      } else if (y - startY < -6) {
        armed = false;
        return;
      } else {
        return;
      }
    }
    e.preventDefault();
    const raw = y - startY;
    // pulled up past its rest, the sheet resists like a rubber band
    dy = raw >= 0 ? raw : -Math.sqrt(-raw) * 3;
    const dt = Math.max(1, e.timeStamp - lastT);
    v = 0.6 * v + 0.4 * ((y - lastY) / dt);
    lastY = y;
    lastT = e.timeStamp;
    sheetSpring(d).set(dy);
  }, { passive: false });

  const end = () => {
    if (!dragging) return;
    dragging = false;
    armed = false;
    const speed = v * 1000; // px/s
    if (dy > Math.min(140, d.offsetHeight * 0.28) || speed > 550) {
      feedback.soft();
      closeSheet(d, Math.max(speed, 0));
    } else {
      sheetSpring(d).config(MOTION.soft.response * 0.75, MOTION.soft.bounce).to(0, speed);
    }
  };
  d.addEventListener('touchend', end);
  d.addEventListener('touchcancel', end);
}

document.querySelectorAll('dialog.sheet').forEach((d) => {
  d.addEventListener('close', unlockPage);
  d.addEventListener('click', (e) => {
    if (e.target === d) closeSheet(d);
    if (e.target.closest('[data-close]')) closeSheet(d);
  });
  // Escape: leave the same way as by hand
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet(d);
  });
  attachSheetDrag(d);
});

// add and edit
const PRESETS = [
  { name: 'Wasser trinken', icon: 'drop', goal: { target: 2, step: 0.25, unit: 'L' } },
  { name: 'Lesen', icon: 'book', goal: { target: 20, step: 5, unit: 'Seiten' } },
  { name: 'Schritte', icon: 'steps', goal: { target: 10000, step: 1000, unit: 'Schritte' } },
  { name: 'Meditation', icon: 'lotus', goal: { target: 10, step: 5, unit: 'Min.' } },
  { name: 'Laufen', icon: 'shoe', goal: { target: 5, step: 1, unit: 'km' } },
  { name: 'Liegestütze', icon: 'dumbbell', goal: { target: 50, step: 10, unit: 'Wdh.' } },
  { name: 'Sprache lernen', icon: 'speech', goal: { target: 15, step: 5, unit: 'Min.' } },
  { name: 'Supplements', icon: 'pill', items: SUPPLEMENTS },
  { name: 'Training', icon: 'dumbbell' },
  { name: 'Früh aufstehen', icon: 'sunrise' },
  { name: 'Kein Alkohol', icon: 'noalcohol' },
  { name: 'Kalt duschen', icon: 'snowflake' },
  { name: 'Journaling', icon: 'pen' },
];
const UNITS = ['L', 'ml', 'Gläser', 'g', 'Seiten', 'Min.', 'Std.', 'km', 'Schritte', 'Wdh.', 'Mal'];
const presetFor = (name) => PRESETS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());

// the form's state: which ritual is edited (none when adding), its symbol,
// whether the symbol was chosen by hand, and the kind of goal
const draft = { editId: null, icon: 'ring', iconChosen: false, kind: 'check', items: [] };

function buildAddSheet() {
  const presets = $('#add-presets');
  presets.innerHTML = PRESETS.map((p, i) => `<button type="button" class="pick preset" data-preset="${i}">${iconSVG(p.icon)}<span>${p.name}</span></button>`).join('');
  presets.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    const p = PRESETS[Number(b.dataset.preset)];
    $('#add-name').value = p.name;
    fillDraft({ icon: p.icon, iconChosen: true, goal: p.goal, items: p.items?.map((name) => ({ id: newId(), name })) });
    feedback.soft();
  });

  const grid = $('#add-icons');
  grid.innerHTML = ICON_IDS.map((id) => `<button type="button" class="icon-opt" role="radio" data-icon="${id}" aria-label="${ICONS[id].label}" title="${ICONS[id].label}">${iconSVG(id)}</button>`).join('');
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-icon]');
    if (!b) return;
    draft.icon = b.dataset.icon;
    draft.iconChosen = true;
    paintDraft();
    feedback.soft();
  });

  document.querySelectorAll('#sheet-add .seg-opt').forEach((b) => b.addEventListener('click', () => {
    draft.kind = b.dataset.kind;
    paintDraft();
    if (draft.kind === 'amount' && !$('#add-target').value) $('#add-target').focus();
    if (draft.kind === 'list' && !draft.items.length) $('#list-new').focus();
    feedback.soft();
  }));

  // the list: rename in place, move up and down, remove, add
  const list = $('#list-items');
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const i = [...list.children].indexOf(b.closest('li'));
    const todo = b.dataset.do;
    if (todo === 'del') draft.items.splice(i, 1);
    else {
      const j = todo === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= draft.items.length) return;
      [draft.items[i], draft.items[j]] = [draft.items[j], draft.items[i]];
    }
    paintList();
    feedback.soft();
  });
  list.addEventListener('input', (e) => {
    const i = [...list.children].indexOf(e.target.closest('li'));
    if (draft.items[i]) draft.items[i].name = e.target.value.slice(0, 60);
  });
  $('#list-add').addEventListener('click', () => {
    takeNewItems();
    $('#list-new').focus();
    feedback.soft();
  });
  $('#list-new').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    takeNewItems();
  });

  const units = $('#add-units');
  units.innerHTML = UNITS.map((u) => `<button type="button" class="pick unit" data-unit="${u}">${u}</button>`).join('');
  units.addEventListener('click', (e) => {
    const b = e.target.closest('[data-unit]');
    if (!b) return;
    $('#add-unit').value = b.dataset.unit;
    paintDraft();
    feedback.soft();
  });

  // the symbol follows the name until one is picked by hand
  $('#add-name').addEventListener('input', () => {
    $('#add-name').closest('.field').classList.remove('is-invalid');
    if (draft.iconChosen) return;
    draft.icon = guessIcon($('#add-name').value);
    paintDraft();
  });
  for (const id of ['#add-target', '#add-step', '#add-unit']) {
    $(id).addEventListener('input', () => {
      $(id).closest('.field').classList.remove('is-invalid');
      paintDraft();
    });
  }
}

// what stands in the field joins the list; several names may come at once
function takeNewItems() {
  const input = $('#list-new');
  for (const name of splitNames(input.value)) if (draft.items.length < MAX_ITEMS) draft.items.push({ id: newId(), name });
  input.value = '';
  $('#list-set .field').classList.remove('is-invalid');
  paintList();
}

function paintList() {
  const btn = (todo, label, path, off) => `<button type="button" class="li-btn" data-do="${todo}" aria-label="${label}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
  $('#list-items').replaceChildren(...draft.items.map((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<input maxlength="60" aria-label="Eintrag ${i + 1}">${btn('up', 'Nach oben', 'M6 14.5l6-6 6 6', i === 0)}${btn('down', 'Nach unten', 'M6 9.5l6 6 6-6', i === draft.items.length - 1)}${btn('del', 'Entfernen', 'M7 7l10 10M17 7L7 17')}`;
    $('input', li).value = it.name;
    return li;
  }));
}

function fillDraft({ icon, iconChosen, goal, items }) {
  draft.icon = icon;
  draft.iconChosen = iconChosen;
  draft.kind = goal ? 'amount' : items?.length ? 'list' : 'check';
  draft.items = (items ?? []).map((it) => ({ ...it }));
  $('#list-new').value = '';
  paintList();
  $('#add-target').value = goal ? num(goal.target) : '';
  $('#add-step').value = goal ? num(goal.step) : '';
  $('#add-unit').value = goal?.unit ?? '';
  document.querySelectorAll('#sheet-add .is-invalid').forEach((f) => f.classList.remove('is-invalid'));
  paintDraft();
}

function paintDraft() {
  document.querySelectorAll('#add-icons .icon-opt').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.icon === draft.icon)));
  document.querySelectorAll('#sheet-add .seg-opt').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.kind === draft.kind)));
  $('#amount-set').hidden = draft.kind !== 'amount';
  $('#list-set').hidden = draft.kind !== 'list';
  const unit = $('#add-unit').value.trim();
  document.querySelectorAll('#add-units .unit').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
  const target = parseNum($('#add-target').value);
  const stepV = parseNum($('#add-step').value);
  const preview = $('#amount-preview');
  if (target > 0 && stepV > 0) {
    const taps = Math.ceil(target / stepV - 1e-9);
    preview.innerHTML = `Ein Tipp: <b>+${withUnit(stepV, unit)}</b> · erledigt bei <b>${withUnit(target, unit)}</b>, nach ${taps} ${taps === 1 ? 'Tipp' : 'Tipps'}`;
  } else {
    preview.textContent = 'Zum Beispiel 2 L am Tag, ein Tipp sind 0,3 L.';
  }
}

function openAdd(editId = null) {
  const h = editId && state.habits.find((x) => x.id === editId);
  draft.editId = h ? h.id : null;
  $('#add-title').textContent = h ? 'Ritual bearbeiten' : 'Neues Ritual';
  $('#add-submit').textContent = h ? 'Speichern' : 'Hinzufügen';
  $('#add-presets').hidden = Boolean(h);
  $('#add-hint').textContent = h
    ? 'Ein neues Ziel gilt für heute und gestern; frühere Tage bleiben, wie sie waren.'
    : 'Ein neues Ritual zählt ab heute. Ihre Karte verlangt ab sofort auch dieses Ritual für einen vollständigen Tag.';
  $('#add-name').value = h ? h.name : '';
  fillDraft(h ? { icon: habitIcon(h), iconChosen: Boolean(h.icon), goal: h.goal, items: h.items } : { icon: 'ring', iconChosen: false, goal: null });
  const d = openSheet('sheet-add');
  d.scrollTop = 0;
  // a list is mostly opened to change the list
  if (h?.items) $('#list-set').closest('.add-group').scrollIntoView({ block: 'start' });
  if (!h) $('#add-name').focus();
}

buildAddSheet();
$('#open-add').addEventListener('click', () => openAdd());

function invalid(sel) {
  const f = $(sel).closest('.field');
  replay(f, 'is-invalid', 99999);
  $(sel).focus();
  feedback.uncheck();
}

$('#add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const dlg = $('#sheet-add');
  if (e.submitter?.value === 'cancel') return closeSheet(dlg);
  const name = $('#add-name').value.trim().slice(0, 40);
  if (!name) return invalid('#add-name');
  let goal = null;
  if (draft.kind === 'amount') {
    const target = parseNum($('#add-target').value);
    const stepV = parseNum($('#add-step').value);
    if (!(target > 0)) return invalid('#add-target');
    if (!(stepV > 0)) return invalid('#add-step');
    goal = { target: Math.min(target, 1e6), step: Math.min(stepV, 1e6), unit: $('#add-unit').value.trim().slice(0, 12) };
  }
  let items = null;
  if (draft.kind === 'list') {
    takeNewItems();
    items = draft.items.map((it) => ({ id: it.id, name: it.name.trim() })).filter((it) => it.name);
    if (!items.length) return invalid('#list-new');
  }
  const spec = { name, icon: draft.icon, goal, items };
  if (draft.editId) editHabit(draft.editId, spec);
  else addHabit(spec);
  closeSheet(dlg);
  feedback.soft();
});

function newHabit({ name, icon, goal, items }) {
  const h = { id: newId(), name: name.slice(0, 40), createdAt: today, log: {} };
  if (icon) h.icon = icon;
  if (goal) {
    h.goal = { ...goal };
    h.amount = {};
  } else if (items?.length) {
    h.items = items;
    h.taken = {};
  }
  return h;
}

function addHabit(spec) {
  const h = newHabit(spec);
  state.habits.push(h);
  state.ack.habits[h.id] = 0;
  persist();
  render();
  // the new row draws in from the left on the smooth spring
  const li = $(`.ritual[data-id="${CSS.escape(h.id)}"]`);
  const { easing, duration } = springEasing(MOTION.smooth.response, MOTION.smooth.bounce);
  li?.animate(
    [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }],
    { duration: reduceMotion.matches ? 1 : duration * 1000, easing },
  );
}

// A changed goal settles the days that can still be changed (today and
// yesterday); the days before stay as they were kept.
function editHabit(id, { name, icon, goal, items }) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  h.name = name;
  h.icon = icon;
  if (goal) {
    h.goal = { ...goal };
    h.amount ??= {};
    for (const key of [today, addDays(today, -1)]) {
      if (!canToggle(h, key, today)) continue;
      if (key in h.amount) setAmount(h, key, h.amount[key]);
      else if (h.log[key] === true) setAmount(h, key, h.goal.target);
    }
  } else {
    delete h.goal;
    delete h.amount;
  }
  if (items) {
    setItems(h, items, today);
  } else {
    delete h.items;
    delete h.taken;
  }
  reconcile();
  persist();
  tidyPictures();
  render();
}

// status ladder
$('#open-status').addEventListener('click', () => {
  renderLadder();
  openSheet('sheet-status');
});

function renderLadder() {
  const snap = snapshot();
  const c = snap.card;
  const list = $('#ladder');
  list.innerHTML = '';
  const best = bestRun(dayCompleteFn(state.habits), today, firstDayOf(state.habits));

  // one card at the top; tapping a tier below shows that card
  const holder = $('#ladder-card');
  holder.innerHTML = '<div></div>';
  const preview = createCard(holder.firstElementChild, { interactive: false });
  const show = (i) => {
    preview.update({ tier: i, name: state.profile.name, since: memberSince(state.profile.since), streak: i === c.tier ? c.count : TIERS[i].days });
    list.querySelectorAll('li').forEach((li, j) => li.classList.toggle('is-shown', j === i));
  };

  TIERS.forEach((t, i) => {
    const li = document.createElement('li');
    const status = i < c.tier ? 'is-reached' : i === c.tier ? 'is-current' : 'is-locked';
    li.className = status;
    li.tabIndex = 0;
    li.style.setProperty('--ta', t.base[0]);
    li.style.setProperty('--tb', t.base[1]);
    li.style.setProperty('--hink', t.ink);
    li.innerHTML = `
      ${emblemHTML(i, 'ladder-emblem')}
      <span class="ladder-body"><span class="ladder-name"></span><span class="label ladder-rank"></span><span class="ladder-line"></span></span>
      <span class="label ladder-state"></span>`;
    li.querySelector('.ladder-name').textContent = t.name;
    li.querySelector('.ladder-rank').textContent = `Rang ${i + 1} · ${t.days ? t.label : 'ab Tag 1'}`;
    li.querySelector('.ladder-line').textContent = t.line;
    li.querySelector('.ladder-state').textContent =
      status === 'is-current' ? 'Ihre Stufe' : status === 'is-reached' ? 'Erreicht' : `in ${daysDat(t.days - c.count)}`;
    li.addEventListener('click', () => { show(i); feedback.soft(); });
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } });
    list.appendChild(li);
  });
  show(c.tier);
  const hint = $('#sheet-status .sheet-hint');
  hint.innerHTML = `Ihre Karte zählt Tage, an denen Sie <em>mindestens 5</em> Rituale erfüllt haben (bei weniger Ritualen: alle). Jedes Ritual sammelt zusätzlich eigene Stufen. Ihre Bestmarke: <em>${days(best)}</em>.`;
}

// calendar: how the last days went, one ring per day
let calMonth = null;
const ym = (key) => key.slice(0, 7);
function shiftMonth(m, n) {
  let [y, mo] = m.split('-').map(Number);
  mo += n;
  while (mo < 1) { mo += 12; y--; }
  while (mo > 12) { mo -= 12; y++; }
  return `${y}-${String(mo).padStart(2, '0')}`;
}
const firstMonth = () => ym([state.profile.since, firstDayOf(state.habits) || today].sort()[0]);

// share of the rituals due that day that were kept; null before the first
function dayScore(key) {
  let due = 0;
  let done = 0;
  for (const h of state.habits) {
    if (h.createdAt > key) continue;
    due++;
    if (h.log[key] === true) done++;
  }
  return due ? done / due : null;
}

function openCalendar() {
  calMonth = ym(today);
  renderCalendar();
  openSheet('sheet-calendar');
}
$('#week').addEventListener('click', openCalendar);
$('#cal-prev').addEventListener('click', () => {
  if (calMonth > firstMonth()) { calMonth = shiftMonth(calMonth, -1); renderCalendar(); feedback.soft(); }
});
$('#cal-next').addEventListener('click', () => {
  if (calMonth < ym(today)) { calMonth = shiftMonth(calMonth, 1); renderCalendar(); feedback.soft(); }
});

function renderCalendar() {
  const first = `${calMonth}-01`;
  const lead = weekdayIndex(first);
  const snap = snapshot();
  $('#cal-month').textContent = `${monthName(first)} ${first.slice(0, 4)}`;
  $('#cal-prev').disabled = calMonth <= firstMonth();
  $('#cal-next').disabled = calMonth >= ym(today);

  let html = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => `<span class="cal-wd" aria-hidden="true">${d}</span>`).join('');
  html += '<span class="cal-pad"></span>'.repeat(lead);
  let full = 0;
  let counted = 0;
  let kept = 0;
  const targets = [];
  for (let d = first, i = 0; ym(d) === calMonth; d = addDays(d, 1), i++) {
    const n = Number(d.slice(8));
    const cls = ['cal-day', 'day'];
    let p = 0;
    let label;
    if (d > today) {
      cls.push('is-future');
      label = `${n}.`;
    } else {
      const sc = dayScore(d);
      if (sc === null) {
        cls.push('is-void');
        label = `${n}.: noch keine Rituale`;
      } else {
        p = sc;
        // today only counts once it is complete; until then it is still open
        if (d !== today || sc === 1) { counted++; kept += sc; if (sc === 1) full++; }
        cls.push(sc === 1 ? 'is-full' : sc > 0 ? 'is-part' : d === today ? 'is-open' : 'is-miss');
        label = `${n}.: ${Math.round(sc * 100)} Prozent`;
      }
    }
    if (d === today) cls.push('is-today');
    targets.push(p);
    html += `<span class="${cls.join(' ')}" role="gridcell" aria-label="${label}" style="--i:${i}"><b>${n}</b></span>`;
  }
  const grid = $('#cal-grid');
  grid.innerHTML = html;
  // the rings draw themselves, one day after the other
  const cells = grid.querySelectorAll('.cal-day');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cells.forEach((c, i) => c.style.setProperty('--p', targets[i].toFixed(3)));
  }));

  const rate = counted ? Math.round((kept / counted) * 100) : 0;
  $('#cal-stats').innerHTML = `
    <div class="hd-stat"><b>${full}</b><span class="label">Vollzählig</span></div>
    <div class="hd-stat"><b>${rate}<small>%</small></b><span class="label">Quote</span></div>
    <div class="hd-stat"><b>${snap.card.count}</b><span class="label">Serie</span></div>`;
}

// habit detail
function openHabit(id) {
  openHabitId = id;
  renderHabitSheet();
  openSheet('sheet-habit').scrollTop = 0;
  document.querySelectorAll('#habit-body .hd-stat b').forEach((b) => countUp(b, Number(b.textContent)));
}

let stage = null;

function renderHabitSheet() {
  const h = state.habits.find((x) => x.id === openHabitId);
  const body = $('#habit-body');
  if (!h) return;
  const isDone = habitDoneFn(h);

  body.innerHTML = `
    <div class="sheet-head">
      <input class="hd-title" id="habit-title" maxlength="40" aria-label="Bezeichnung des Rituals (antippen zum Umbenennen)">
      <button class="icon-btn" data-close autofocus aria-label="Schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="hd-stage"></div>
    ${h.goal ? `<div class="hd-today">
      <div class="hd-amount"><b id="hd-amount"></b><span id="hd-target"></span></div>
      <div class="hd-steppers">
        <button class="stepper" type="button" id="hd-minus"></button>
        <button class="stepper is-plus" type="button" id="hd-plus"></button>
      </div>
      <div class="hd-bar" aria-hidden="true"><i id="hd-bar"></i></div>
    </div>` : ''}
    <div class="hd-card"><div></div></div>
    <div class="hd-stats">
      <div class="hd-stat"><b></b><span class="label">Serie</span></div>
      <div class="hd-stat"><b></b><span class="label">Bestmarke</span></div>
      <div class="hd-stat"><b></b><span class="label">Gesamt</span></div>
    </div>
    <div class="label hd-caption"><span>Logbuch</span><span></span></div>
    <div class="hd-log" aria-hidden="true"></div>
    <ol class="hd-path"></ol>
    <div class="hd-actions">
      <button class="btn-quiet" type="button" id="habit-edit">${h.items ? 'Liste und Symbol ändern' : 'Ziel und Symbol ändern'}</button>
      <button class="btn-quiet danger" type="button" id="habit-delete">Ritual entfernen</button>
    </div>`;

  const card = createCard($('.hd-card > div', body));
  const day = today;

  // logbook: 16 weeks, Monday first
  const log = $('.hd-log', body);
  const start = addDays(day, -weekdayIndex(day) - 15 * 7);
  let cells = '';
  for (let i = 0; i < 16 * 7; i++) {
    const d = addDays(start, i);
    const cls = [];
    if (d < h.createdAt || d > day) cls.push('void');
    else if (isDone(d)) cls.push('on');
    if (d === day) cls.push('is-today');
    cells += `<i class="${cls.join(' ')}" style="--c:${Math.floor(i / 7)}"></i>`;
  }
  log.innerHTML = cells;
  $('.hd-caption span:last-child', body).textContent = `16 Wochen · seit ${monthShort(start)}`;

  // everything below the stage that follows from today's check
  const paint = () => {
    const s = habitStreak(h, today, state.profile.streakFrom);
    const tier = tierIndex(s.count);
    body.style.setProperty('--hink', TIERS[tier].ink);
    card.update({ tier, name: h.name, since: memberSince(h.createdAt), sinceLabel: 'Seit', streak: s.count });
    const figures = [s.count, bestRun(isDone, today, h.createdAt), totalDone(isDone, today, h.createdAt)];
    body.querySelectorAll('.hd-stat b').forEach((b, i) => { b.textContent = figures[i]; });
    $('.is-today', log)?.classList.toggle('on', isDone(today));

    const path = $('.hd-path', body);
    path.replaceChildren();
    let nextMarked = false;
    TIERS.slice(1).forEach((t) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.className = 'path-name';
      name.innerHTML = `${emblemHTML(TIERS.indexOf(t))}<b>${t.name}</b> · ${t.label}`;
      const when = document.createElement('span');
      when.className = 'when';
      if (s.count >= t.days && s.runStart) {
        li.className = 'is-reached';
        when.textContent = `erreicht am ${formatShort(addDays(s.runStart, t.days - 1))}`;
      } else {
        if (!nextMarked) li.className = 'is-next';
        nextMarked = true;
        when.textContent = `in ${daysDat(t.days - s.count)}`;
      }
      li.append(name, when);
      path.appendChild(li);
    });
  };
  paint();

  stage = createStage(h, () => today, {
    take(itemId, on) {
      change(h.id, today, () => setItem(h, today, itemId, on));
      paint();
    },
    toggle() {
      toggle(h.id, today);
      paint();
    },
    picture: openPicture,
  });
  $('.hd-stage', body).append(stage.root);

  const title = $('#habit-title', body);
  title.value = h.name;
  title.addEventListener('change', () => {
    const v = title.value.trim();
    if (v) h.name = v.slice(0, 40);
    title.value = h.name;
    persist();
    render();
    paint();
  });
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') title.blur();
  });

  // today's amount, by the step up or down
  if (h.goal) {
    const paintToday = () => {
      const a = h.amount?.[today] ?? 0;
      $('#hd-amount', body).textContent = num(a);
      $('#hd-target', body).textContent = ` / ${withUnit(h.goal.target, h.goal.unit)}`;
      $('#hd-minus', body).textContent = `−${num(h.goal.step)}`;
      $('#hd-minus', body).setAttribute('aria-label', `${withUnit(h.goal.step, h.goal.unit)} abziehen`);
      $('#hd-minus', body).disabled = a <= 0;
      $('#hd-plus', body).textContent = `+${num(h.goal.step)}`;
      $('#hd-plus', body).setAttribute('aria-label', `${withUnit(h.goal.step, h.goal.unit)} hinzufügen`);
      $('#hd-bar', body).style.setProperty('--q', Math.min(1, a / h.goal.target).toFixed(3));
      $('.hd-today', body).classList.toggle('is-done', h.log[today] === true);
    };
    const by = (dir) => {
      const a = h.amount?.[today] ?? 0;
      change(h.id, today, () => setAmount(h, today, a + dir * h.goal.step));
      paintToday();
      paint();
      stage.amount(dir);
      replay($('.hd-amount', body), 'punch', 1200);
    };
    $('#hd-minus', body).addEventListener('click', () => by(-1));
    $('#hd-plus', body).addEventListener('click', () => by(1));
    paintToday();
  }

  $('#habit-edit', body).addEventListener('click', () => {
    closeSheet($('#sheet-habit'));
    setTimeout(() => openAdd(h.id), reduceMotion.matches ? 0 : 180);
  });

  // delete with a second tap to confirm
  const del = $('#habit-delete', body);
  let armed = 0;
  del.addEventListener('click', () => {
    if (!armed) {
      del.textContent = 'Wirklich entfernen? Erneut tippen.';
      armed = setTimeout(() => {
        armed = 0;
        del.textContent = 'Ritual entfernen';
      }, 4000);
      return;
    }
    clearTimeout(armed);
    state.habits = state.habits.filter((x) => x.id !== h.id);
    reconcile();
    persist();
    tidyPictures();
    closeSheet($('#sheet-habit'));
    render();
  });
}

// ── A picture for a product ───────────────────────────────────────────────
// Search opens in the browser; the picture comes back by copy and paste or
// from the photo library. Nothing of it leaves the device.

const shotDraft = { id: null, name: '', orig: null, cut: null, useCut: true, url: null, job: 0 };

function openPicture({ id, name }) {
  const p = picture(id);
  Object.assign(shotDraft, { id, name, orig: p?.rec.orig ?? null, cut: p?.rec.cut ?? null, useCut: p ? p.rec.useCut : true, job: shotDraft.job + 1 });
  $('#pic-title').textContent = name;
  $('#pic-query').value = searchTerm(name);
  paintSearch();
  $('#pic-msg').textContent = '';
  $('#pic-remove').hidden = !p;
  $('#sheet-picture').classList.remove('is-busy');
  paintPicture();
  openSheet('sheet-picture').scrollTop = 0;
}

const paintSearch = () => { $('#pic-search').href = searchURL($('#pic-query').value.trim() || shotDraft.name); };

function paintPicture() {
  const d = shotDraft;
  const show = d.useCut && d.cut ? d.cut : d.orig;
  if (d.url) URL.revokeObjectURL(d.url);
  d.url = show ? URL.createObjectURL(show) : null;
  const img = $('#pic-img');
  $('#pic-view').hidden = !show;
  $('#pic-steps').hidden = Boolean(show);
  if (show) img.src = d.url;
  img.className = d.useCut && d.cut ? 'pd-own is-cut' : 'pd-own';
  $('#pic-cut').checked = Boolean(d.useCut && d.cut);
  $('#pic-cut').disabled = !d.cut;
  $('#pic-save').hidden = !show;
}

async function takePicture(blob) {
  const job = ++shotDraft.job;
  const dlg = $('#sheet-picture');
  const msg = $('#pic-msg');
  dlg.classList.add('is-busy');
  msg.textContent = 'Hintergrund wird entfernt …';
  try {
    const { orig, cut, failed } = await prepare(blob);
    if (job !== shotDraft.job) return;
    Object.assign(shotDraft, { orig, cut, useCut: Boolean(cut) });
    msg.textContent = cut ? '' : failed
      ? 'Der Hintergrund lässt sich gerade nicht entfernen. Beim ersten Mal braucht das Internet.'
      : 'Hier ließ sich kein Produkt vom Hintergrund trennen. Ein Bild mit etwas Rand drumherum klappt besser.';
    paintPicture();
    dlg.scrollTo({ top: 0, behavior: 'smooth' });
    feedback.soft();
  } catch {
    if (job === shotDraft.job) msg.textContent = 'Dieses Bild konnte nicht gelesen werden.';
  } finally {
    if (job === shotDraft.job) dlg.classList.remove('is-busy');
  }
}

$('#pic-query').addEventListener('input', paintSearch);
$('#pic-query').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('#pic-search').click();
  }
});
$('#pic-paste').addEventListener('click', async () => {
  const msg = $('#pic-msg');
  try {
    const got = await fromClipboard();
    if (got instanceof Blob) return takePicture(got);
    msg.textContent = got === 'link'
      ? 'Kopiert ist nur Text oder ein Link. Halten Sie das Bild selbst gedrückt und wählen Sie „Kopieren“, oder sichern Sie es in Fotos.'
      : 'Es ist noch kein Bild kopiert.';
  } catch {
    msg.textContent = 'Einfügen wurde nicht erlaubt. Sichern Sie das Bild in Fotos und wählen Sie es dort aus.';
  }
});
$('#pic-file').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (file) takePicture(file);
});
// with a keyboard, ⌘V does it too
document.addEventListener('paste', (e) => {
  if (!$('#sheet-picture').open) return;
  const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
  if (!file) return;
  e.preventDefault();
  takePicture(file);
});
$('#pic-cut').addEventListener('change', (e) => {
  shotDraft.useCut = e.target.checked;
  paintPicture();
  feedback.soft();
});
const pictureChanged = () => {
  stage?.refresh();
  render();
  closeSheet($('#sheet-picture'));
  feedback.soft();
};
$('#pic-save').addEventListener('click', async () => {
  const { id, orig, cut, useCut } = shotDraft;
  try {
    await savePicture(id, { orig, cut, useCut });
    pictureChanged();
  } catch {
    $('#pic-msg').textContent = 'Das Bild konnte nicht gespeichert werden. Vielleicht ist der Speicher voll oder das Fenster privat.';
  }
});
$('#pic-remove').addEventListener('click', async () => {
  await removePicture(shotDraft.id).catch(() => {});
  pictureChanged();
});

// settings
$('#open-settings').addEventListener('click', () => {
  $('#set-name').value = state.profile.name;
  $('#set-sound').checked = state.settings.sound;
  $('#set-haptics').checked = state.settings.haptics;
  $('#data-msg').textContent = '';
  $('#streak-msg').textContent = '';
  openSheet('sheet-settings');
});

$('#set-name').addEventListener('input', (e) => {
  state.profile.name = e.target.value.trim().slice(0, 24);
  persist();
  render();
});

$('#set-sound').addEventListener('change', (e) => {
  state.settings.sound = e.target.checked;
  configureFeedback(state.settings);
  persist();
  feedback.soft();
});

$('#set-haptics').addEventListener('change', (e) => {
  state.settings.haptics = e.target.checked;
  configureFeedback(state.settings);
  persist();
});

$('#export').addEventListener('click', async () => {
  const pictures = await exportPictures().catch(() => ({}));
  const blob = new Blob([JSON.stringify({ ...state, pictures }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ritual-${today}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  $('#data-msg').textContent = 'Export erstellt.';
});

$('#import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    const next = sanitize(raw);
    next.onboarded = true;
    state = next;
    seedLists(state, today, newId);
    configureFeedback(state.settings);
    reconcile();
    persist();
    await importPictures(raw.pictures).catch(() => {});
    tidyPictures();
    render();
    $('#data-msg').textContent = `Import abgeschlossen: ${state.habits.length} Rituale.`;
  } catch (err) {
    $('#data-msg').textContent = 'Diese Datei konnte nicht gelesen werden.';
  }
});

let resetArmed = 0;
// streak reset: the card starts counting again from today; logs stay
let streakArmed = 0;
$('#reset-streak').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!streakArmed) {
    btn.textContent = 'Wirklich zurücksetzen? Erneut tippen.';
    streakArmed = setTimeout(() => {
      streakArmed = 0;
      btn.textContent = 'Streak zurücksetzen';
    }, 4000);
    return;
  }
  clearTimeout(streakArmed);
  streakArmed = 0;
  btn.textContent = 'Streak zurücksetzen';
  state.profile.streakFrom = today;
  for (const h of state.habits) {
    h.log = {};
    if (h.amount) h.amount = {};
    if (h.taken) h.taken = {};
  }
  reconcile();
  persist();
  render();
  feedback.uncheck();
  $('#streak-msg').textContent = 'Zurückgesetzt. Alle Streaks und erledigten Tage sind gelöscht.';
});

$('#reset').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!resetArmed) {
    btn.textContent = 'Wirklich alles löschen?';
    resetArmed = setTimeout(() => {
      resetArmed = 0;
      btn.textContent = 'Alles zurücksetzen';
    }, 4000);
    return;
  }
  clear();
  clearPictures().finally(() => location.reload());
});

// ── List interactions ─────────────────────────────────────────────────────

$('#rituals').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.seal, .catchup')) feedback.press();
});

$('#rituals').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('.ritual').dataset.id;
  const action = btn.dataset.action;
  if (action === 'toggle') toggle(id, today);
  else if (action === 'catchup') toggle(id, addDays(today, -1));
  else if (action === 'open') openHabit(id);
});

// ── Welcome ───────────────────────────────────────────────────────────────

const SUGGESTIONS = ['Wasser trinken', 'Lesen', 'Training', 'Meditation', 'Schritte', 'Früh aufstehen', 'Kein Alkohol', 'Journaling', 'Kalt duschen', 'Sprache lernen'];

function showWelcome() {
  state = blankState(today);
  const wrap = $('#welcome');
  wrap.hidden = false;
  const card = createCard($('#welcome-card'));
  const paint = () =>
    card.update({ tier: 0, name: $('#welcome-name').value.trim() || 'Ihr Name', since: memberSince(today), streak: 0 });
  paint();

  $('#welcome-name').addEventListener('input', paint);
  setTimeout(() => $('#welcome-name').focus({ preventScroll: true }), 900);

  $('#step-name').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#welcome-name').value.trim();
    if (!name) return;
    state.profile.name = name.slice(0, 24);
    feedback.soft();
    $('#step-name').hidden = true;
    $('#step-rituals').hidden = false;
  });

  const chosen = new Set();
  const picks = $('#picks');
  const issue = $('#issue-card');
  const addPick = (label, pressed = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(pressed));
    if (pressed) chosen.add(label);
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      on ? chosen.add(label) : chosen.delete(label);
      issue.disabled = chosen.size === 0;
      feedback.soft();
    });
    picks.appendChild(b);
    issue.disabled = chosen.size === 0;
  };
  SUGGESTIONS.forEach((s) => addPick(s));

  const custom = $('#welcome-custom');
  const addCustom = () => {
    const v = custom.value.trim().slice(0, 40);
    if (!v || chosen.has(v)) return;
    addPick(v, true);
    custom.value = '';
  };
  $('#welcome-custom-add').addEventListener('click', addCustom);
  custom.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustom();
    }
  });

  $('#step-rituals').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!chosen.size) return;
    for (const name of chosen) {
      // a suggestion brings its symbol and amount along
      const p = presetFor(name);
      const h = newHabit({ name, icon: p?.icon ?? guessIcon(name), goal: p?.goal ?? null });
      state.habits.push(h);
      state.ack.habits[h.id] = 0;
    }
    state.onboarded = true;
    persist();
    feedback.dayComplete();
    wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduceMotion.matches ? 1 : 500, fill: 'forwards' }).onfinish = () => {
      wrap.hidden = true;
      showApp();
    };
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────

function showApp() {
  const app = $('#app');
  app.hidden = false;
  if (!mainCard) {
    mainCard = createCard($('#card'));
    // a tap lifts the card a breath, and on iOS asks to follow the phone
    $('#card').addEventListener('click', () => {
      mainCard.impulse({ lift: 0.035 });
      feedback.soft();
      requestMotion();
    });
  }
  app.classList.add('is-entering');
  setTimeout(() => app.classList.remove('is-entering'), 2200);
  render();
}

function checkDay() {
  const k = todayKey();
  if (k !== today) {
    today = k;
    reconcile();
    persist();
    // an open page belongs to the day before
    if ($('#sheet-habit').open) renderHabitSheet();
  }
  render();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDay();
});

if (state && state.onboarded) {
  configureFeedback(state.settings);
  seedLists(state, today, newId);
  reconcile();
  persist();
  showApp();
  loadPictures().then(render);
} else {
  configureFeedback({ sound: true, haptics: true });
  showWelcome();
}

// Only as a top-level page: embedded frames (previews, sandboxes) may not run workers.
const topLevel = (() => { try { return window.self === window.top; } catch { return false; } })();
if (topLevel && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) {
  // look for a new version on every start and every return to the app
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
  // once it has taken over, show it as soon as nothing is open
  let known = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!known) { known = true; return; }
    const show = () => {
      const busy = document.querySelector('dialog[open]') || ceremonyBusy || pressed || !$('#welcome').hidden;
      if (busy) setTimeout(show, 1000);
      else location.reload();
    };
    show();
  });
}

// App feel: Safari ignores user-scalable=no, so pinch zoom is stopped here,
// and long presses outside text fields open no context menu.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('input, textarea')) e.preventDefault();
});

// Navigation bar: transparent at rest, solid once content scrolls beneath it.
const topBar = $('.top');
const onScroll = () => topBar.classList.toggle('is-scrolled', (lockedY ?? window.scrollY) > 4);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
