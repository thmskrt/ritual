import { todayKey, addDays, formatLong, formatShort, memberSince, msUntilMidnight, weekdayIndex, monthShort, monthName, formatCompact } from './dates.js';
import { TIERS, MAX_TIER, tierIndex, tierProgress } from './tiers.js';
import { habitStreak, cardStreak, canToggle, bestRun, totalDone, habitDoneFn, dayCompleteFn, firstDayOf } from './streak.js';
import { load, save, blankState, sanitize, clear, newId } from './store.js';
import { createCard, TEXTURES, rosetteURL, requestMotion } from './card.js';
import { setOdometer } from './odometer.js';
import { feedback, configureFeedback } from './sound.js';
import { Spring, MOTION } from './spring.js';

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
const PRESSABLE = '.seal, .btn, .btn-quiet, .pick, .catchup, .add, .icon-btn, .status, .toggle, .ladder li, .top-date, .cal-day';
const pressDepth = (el) => (el.matches('.seal') ? 0.92 : el.matches('.status, .add, .ladder li, .toggle') ? 0.985 : 0.96);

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

const WORDS = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const word = (n) => (n <= 12 ? WORDS[n] : String(n));
const days = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
// dative: "seit 3 Tagen", "Serie von 4 Tagen"
const daysDat = (n) => `${n} ${n === 1 ? 'Tag' : 'Tagen'}`;

const TURNDOWN = [
  (n) => `Vollzählig. Tag ${n}.`,
  () => 'Alle Rituale erfüllt.',
  (n) => `Notiert. Ihre Serie steht bei ${n}.`,
  () => 'Tadellos.',
  () => 'Erledigt, bevor der Tag danach fragen konnte.',
  () => 'Ein weiterer Tag in Ihrer Bilanz.',
  () => 'Der Rest des Tages gehört Ihnen.',
  (n) => `${days(n)}. Ohne Ausnahme.`,
];

function greeting() {
  const h = new Date().getHours();
  const part = h >= 5 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 ? 'Guten Tag' : 'Guten Abend';
  return state.profile.name ? `${part}, ${state.profile.name}.` : `${part}.`;
}

// ── State ─────────────────────────────────────────────────────────────────

function snapshot() {
  const card = cardStreak(state.habits, today);
  const habits = {};
  for (const h of state.habits) {
    const s = habitStreak(h, today);
    habits[h.id] = { ...s, tier: tierIndex(s.count) };
  }
  return { card: { ...card, tier: tierIndex(card.count) }, habits };
}

function persist() {
  save(state);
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

  $('#today-date').textContent = formatCompact(today);
  $('#open-calendar').setAttribute('aria-label', `${formatLong(today)}. Bilanz der letzten Tage öffnen`);
  $('#today-date').dateTime = today;
  $('#greeting').textContent = greeting();

  mainCard.update({
    tier: snap.card.tier,
    name: state.profile.name,
    since: memberSince(state.profile.since),
    streak: snap.card.count,
  });
  const total = state.habits.length;
  const doneToday = state.habits.filter((h) => snap.habits[h.id].todayDone).length;
  mainCard.charge(total ? doneToday / total : 0);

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
  btn.style.setProperty('--now-a', cur.base[0]);
  btn.style.setProperty('--now-b', cur.base[1]);
  btn.style.setProperty('--next-ink', to.ink);
  btn.style.setProperty('--next-a', to.base[0]);
  btn.style.setProperty('--next-b', to.base[1]);
  btn.classList.toggle('is-max', !next);
  btn.classList.toggle('is-close', !!next && p.remaining <= 3);
  $('#status-next').textContent = to.name;

  const bar = $('#status-bar');
  let segs;
  let fill;
  if (!next) {
    $('#status-left').textContent = '';
    $('#status-unit').textContent = 'Höchste Stufe';
    segs = 12;
    fill = () => 1;
  } else {
    setOdometer($('#status-left'), p.remaining, 1);
    let unit = p.remaining === 1 ? 'Tag' : 'Tage';
    if (p.remaining === 1 && !c.todayDone && !c.yesterdayOpen && state.habits.length) unit = 'Tag, heute erreichbar';
    $('#status-unit').textContent = unit;
    const span = next.days - cur.days;
    const done = c.count - cur.days;
    segs = span <= 16 ? span : Math.ceil(span / 7);
    const per = span / segs;
    fill = (i) => Math.max(0, Math.min(1, (done - i * per) / per));
  }
  if (bar.children.length !== segs) {
    bar.innerHTML = '<i></i>'.repeat(segs);
    bar.classList.toggle('is-weeks', segs > 16 || (!!next && next.days - cur.days > 16));
  }
  [...bar.children].forEach((el, i) => {
    el.style.setProperty('--i', i);
    el.style.setProperty('--mix', `${Math.round((segs > 1 ? i / (segs - 1) : 1) * 100)}%`);
    el.style.setProperty('--f', fill(i).toFixed(3));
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
    el.innerHTML = '<span class="risk-text"></span><span class="risk-clock"><b data-clock></b><span class="label">bis Mitternacht</span></span>';
    $('.risk-text', el).textContent = `Gestern ist noch offen. Tragen Sie unten nach, was fehlt, sonst beginnt Ihre Serie von ${daysDat(c.count)} neu.`;
    tickClocks();
  } else {
    el.hidden = true;
    el.textContent = '';
  }
}

const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg>';

function createRow(h) {
  const li = document.createElement('li');
  li.className = 'ritual';
  li.dataset.id = h.id;
  li.innerHTML = `
    <button class="ritual-main" type="button" data-action="open">
      <span class="ritual-name"></span>
      <span class="leader" aria-hidden="true"></span>
      <span class="ritual-streak"></span>
    </button>
    <button class="seal" type="button" data-action="toggle" aria-pressed="false">${CHECK_SVG}</button>
    <div class="ritual-meta">
      <span class="ritual-tier"></span>
      <span class="notches" aria-hidden="true">${'<i class="notch"></i>'.repeat(7)}</span>
    </div>
    <button class="catchup" type="button" data-action="catchup" hidden></button>`;
  return li;
}

function updateRow(li, h, s) {
  const yesterday = addDays(today, -1);
  const t = TIERS[s.tier];
  li.style.setProperty('--hink', t.ink);
  li.style.setProperty('--ta', t.base[0]);
  li.style.setProperty('--tb', t.base[1]);
  li.dataset.tier = s.tier;
  li.classList.toggle('is-done', s.todayDone);

  $('.ritual-name', li).textContent = h.name;
  $('.ritual-main', li).setAttribute('aria-label', `${h.name}: ${days(s.count)} in Folge, Details öffnen`);
  setOdometer($('.ritual-streak', li), s.count, 1);

  const seal = $('.seal', li);
  seal.setAttribute('aria-pressed', String(s.todayDone));
  seal.setAttribute('aria-label', `${h.name} heute erledigt`);

  $('.ritual-tier', li).textContent = TIERS[s.tier].name;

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
    cu.innerHTML = s.atRisk
      ? `Gestern nachtragen <small>Serie von ${s.count} fällt in <span data-clock></span></small>`
      : `Gestern nachtragen <small>noch <span data-clock></span> möglich</small>`;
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
    updateRow(li, h, snap.habits[h.id]);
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
    week.innerHTML = WD.map((d, i) => `<span class="wk"><small>${d}</small><i style="--i:${i}"><b>${Number(addDays(monday, i).slice(8))}</b></i></span>`).join('');
  }
  week.querySelectorAll('.wk').forEach((el, i) => {
    const key = addDays(monday, i);
    const sc = key > today ? null : dayScore(key);
    el.classList.toggle('is-today', key === today);
    el.classList.toggle('is-future', key > today);
    el.classList.toggle('is-full', sc === 1);
    const p = (sc ?? 0).toFixed(3);
    const ring = el.querySelector('i');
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

function toggle(id, key) {
  const h = state.habits.find((x) => x.id === id);
  if (!h || !canToggle(h, key, today) || ceremonyBusy) return;

  const before = snapshot();
  const wasDone = h.log[key] === true;
  if (wasDone) delete h.log[key];
  else h.log[key] = true;
  const after = snapshot();

  const queue = [];
  if (!wasDone) {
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
  if (!wasDone && li) fire(li, key === today);

  render();

  if (wasDone) {
    feedback.uncheck();
    return;
  }

  // every ritual of the day rings a step higher than the one before
  const due = state.habits.filter((x) => x.createdAt <= key);
  feedback.check(due.filter((x) => x.log[key] === true).length, due.length);

  const yesterday = addDays(today, -1);
  const cardRescued = key === yesterday && before.card.atRisk && !after.card.atRisk;
  const habitRescued = key === yesterday && before.habits[id].atRisk && !after.habits[id].atRisk;
  const dayDone = !before.card.todayDone && after.card.todayDone;

  if (queue.length) {
    setTimeout(() => runCeremonies(queue), reduceMotion.matches ? 0 : 650);
  } else if (cardRescued) {
    setTimeout(() => {
      feedback.rescue();
      mainCard.sweep();
      mainCard.impulse({ y: -90, lift: 0.05 });
      announce('Serie gerettet', days(after.card.count), `Serie gerettet. ${days(after.card.count)}.`);
    }, 260);
  } else if (dayDone) {
    // the day is complete: the card rises a little towards you, the light
    // runs across it once, and it settles back
    setTimeout(() => {
      mainCard.impulse({ y: -120, rx: 36, lift: 0.07 });
      feedback.dayComplete();
      mainCard.sweep();
      const pick = TURNDOWN[Math.floor(Math.random() * TURNDOWN.length)];
      if (after.card.atRisk) announce('Heute vollzählig', 'Gestern offen', 'Heute vollzählig. Gestern fehlt noch.');
      else announce('Vollzählig', `Tag ${after.card.count}`, pick(after.card.count));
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
// a moment, the dotted leader draws through to a solid line and the streak
// turns over.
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

// Good news goes where the eye is: under the card if it is in view, otherwise
// into the navigation bar, which is always on screen.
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
  for (const c of queue) await ceremony(c);
  ceremonyBusy = false;
  mainCard.sweep();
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

    // one stone per tier above the first; the new one is set during the reveal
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
          card.sweep();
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

// add
$('#open-add').addEventListener('click', () => {
  $('#add-name').value = '';
  openSheet('sheet-add');
  $('#add-name').focus();
});

$('#add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const dlg = $('#sheet-add');
  if (e.submitter?.value === 'cancel') return closeSheet(dlg);
  const name = $('#add-name').value.trim();
  if (!name) return;
  addHabit(name);
  closeSheet(dlg);
  feedback.soft();
});

function addHabit(name) {
  const h = { id: newId(), name: name.slice(0, 40), createdAt: today, log: {} };
  state.habits.push(h);
  state.ack.habits[h.id] = 0;
  persist();
  render();
  const li = $(`.ritual[data-id="${CSS.escape(h.id)}"]`);
  li?.animate(
    [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }],
    { duration: reduceMotion.matches ? 1 : 600, easing: 'cubic-bezier(0.16, 0.84, 0.24, 1)' },
  );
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
      <span class="ladder-days"><b></b><small>${t.days === 1 ? 'Tag' : 'Tage'}</small></span>
      <span class="ladder-body"><span class="ladder-name"></span><span class="ladder-line"></span></span>
      <span class="label ladder-state"></span>`;
    li.querySelector('.ladder-days b').textContent = t.days;
    li.querySelector('.ladder-name').textContent = t.name;
    li.querySelector('.ladder-line').textContent = t.line;
    li.querySelector('.ladder-state').textContent =
      status === 'is-current' ? 'Ihre Stufe' : status === 'is-reached' ? 'Erreicht' : `in ${daysDat(t.days - c.count)}`;
    li.addEventListener('click', () => { show(i); feedback.soft(); });
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i); } });
    list.appendChild(li);
  });
  show(c.tier);
  const hint = $('#sheet-status .sheet-hint');
  hint.innerHTML = `Ihre Karte zählt Tage, an denen Sie <em>alle</em> Rituale erfüllt haben. Jedes Ritual sammelt zusätzlich eigene Stufen. Ihre Bestmarke: <em>${days(best)}</em>.`;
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
$('#open-calendar').addEventListener('click', openCalendar);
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
    const cls = ['cal-day'];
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
  openSheet('sheet-habit');
  document.querySelectorAll('#habit-body .hd-stat b').forEach((b) => countUp(b, Number(b.textContent)));
}

function renderHabitSheet() {
  const h = state.habits.find((x) => x.id === openHabitId);
  const body = $('#habit-body');
  if (!h) return;
  const s = habitStreak(h, today);
  const tier = tierIndex(s.count);
  const isDone = habitDoneFn(h);
  const best = bestRun(isDone, today, h.createdAt);
  const total = totalDone(isDone, today, h.createdAt);
  body.style.setProperty('--hink', TIERS[tier].ink);

  body.innerHTML = `
    <div class="sheet-head">
      <input class="hd-title" id="habit-title" maxlength="40" aria-label="Bezeichnung des Rituals (antippen zum Umbenennen)">
      <button class="icon-btn" data-close autofocus aria-label="Schließen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="hd-card"><div></div></div>
    <div class="hd-stats">
      <div class="hd-stat"><b>${s.count}</b><span class="label">Serie</span></div>
      <div class="hd-stat"><b>${best}</b><span class="label">Bestmarke</span></div>
      <div class="hd-stat"><b>${total}</b><span class="label">Gesamt</span></div>
    </div>
    <div class="label hd-caption"><span>Logbuch</span><span></span></div>
    <div class="hd-log" aria-hidden="true"></div>
    <ol class="hd-path"></ol>
    <div><button class="btn-quiet danger" type="button" id="habit-delete">Ritual entfernen</button></div>`;

  const title = $('#habit-title', body);
  title.value = h.name;
  title.addEventListener('change', () => {
    const v = title.value.trim();
    if (v) h.name = v.slice(0, 40);
    title.value = h.name;
    persist();
    render();
    card.update({ tier, name: h.name, since: memberSince(h.createdAt), sinceLabel: 'Seit', streak: s.count });
  });
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') title.blur();
  });

  const card = createCard($('.hd-card > div', body));
  card.update({ tier, name: h.name, since: memberSince(h.createdAt), sinceLabel: 'Seit', streak: s.count });

  // logbook: 16 weeks, Monday first
  const log = $('.hd-log', body);
  const start = addDays(today, -weekdayIndex(today) - 15 * 7);
  let cells = '';
  for (let i = 0; i < 16 * 7; i++) {
    const d = addDays(start, i);
    const cls = [];
    if (d < h.createdAt || d > today) cls.push('void');
    else if (isDone(d)) cls.push('on');
    if (d === today) cls.push('is-today');
    cells += `<i class="${cls.join(' ')}" style="--c:${Math.floor(i / 7)}"></i>`;
  }
  log.innerHTML = cells;
  $('.hd-caption span:last-child', body).textContent = `16 Wochen · seit ${monthShort(start)}`;

  // tier path
  const path = $('.hd-path', body);
  let nextMarked = false;
  TIERS.slice(1).forEach((t) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = `${t.name} · ${t.label}`;
    const when = document.createElement('span');
    when.className = 'when';
    if (s.count >= t.days && s.runStart) {
      li.className = 'is-reached';
      when.textContent = `erreicht am ${formatShort(addDays(s.runStart, t.days - 1))}`;
    } else if (!nextMarked) {
      nextMarked = true;
      li.className = 'is-next';
      when.textContent = `in ${daysDat(t.days - s.count)}`;
    } else {
      when.textContent = `in ${daysDat(t.days - s.count)}`;
    }
    li.append(name, when);
    path.appendChild(li);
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
    closeSheet($('#sheet-habit'));
    render();
  });
}

// settings
$('#open-settings').addEventListener('click', () => {
  $('#set-name').value = state.profile.name;
  $('#set-sound').checked = state.settings.sound;
  $('#set-haptics').checked = state.settings.haptics;
  $('#data-msg').textContent = '';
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

$('#export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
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
    const next = sanitize(JSON.parse(await file.text()));
    next.onboarded = true;
    state = next;
    configureFeedback(state.settings);
    reconcile();
    persist();
    render();
    $('#data-msg').textContent = `Import abgeschlossen: ${state.habits.length} Rituale.`;
  } catch (err) {
    $('#data-msg').textContent = 'Diese Datei konnte nicht gelesen werden.';
  }
});

let resetArmed = 0;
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
  location.reload();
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

const SUGGESTIONS = ['Lesen', 'Training', 'Meditation', 'Früh aufstehen', 'Kein Alkohol', 'Journaling', 'Spaziergang', 'Kalt duschen', 'Sprache lernen', 'Kein Zucker'];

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
    card.sweep();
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
      const id = newId();
      state.habits.push({ id, name, createdAt: today, log: {} });
      state.ack.habits[id] = 0;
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
    $('#card').addEventListener('click', () => {
      mainCard.sweep();
      feedback.soft();
      requestMotion();
    });
  }
  app.classList.add('is-entering');
  setTimeout(() => app.classList.remove('is-entering'), 2200);
  render();
  setTimeout(() => mainCard.sweep(), 900);
}

function checkDay() {
  const k = todayKey();
  if (k !== today) {
    today = k;
    reconcile();
    persist();
  }
  render();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDay();
});

if (state && state.onboarded) {
  configureFeedback(state.settings);
  reconcile();
  persist();
  showApp();
} else {
  configureFeedback({ sound: true, haptics: true });
  showWelcome();
}

// Only as a top-level page: embedded frames (previews, sandboxes) may not run workers.
const topLevel = (() => { try { return window.self === window.top; } catch { return false; } })();
if (topLevel && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// App feel: Safari ignores user-scalable=no, so pinch zoom is stopped here,
// and long presses outside text fields open no context menu.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => {
  if (!e.target.closest('input, textarea')) e.preventDefault();
});

// Navigation bar: transparent at rest, solid once content scrolls beneath it.
const topBar = $('.top');
const onScroll = () => topBar.classList.toggle('is-scrolled', window.scrollY > 4);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
