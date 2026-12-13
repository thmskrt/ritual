import { todayKey, addDays, formatLong, formatShort, memberSince, msUntilMidnight, weekdayIndex, monthShort } from './dates.js';
import { TIERS, MAX_TIER, tierIndex, tierProgress } from './tiers.js';
import { habitStreak, cardStreak, canToggle, bestRun, totalDone, habitDoneFn, dayCompleteFn, firstDayOf } from './streak.js';
import { load, save, blankState, sanitize, clear, newId } from './store.js';
import { createCard, TEXTURES, rosetteURL, requestMotion } from './card.js';
import { setOdometer } from './odometer.js';
import { feedback, configureFeedback } from './sound.js';
import { Spring } from './spring.js';

const $ = (sel, root = document) => root.querySelector(sel);
const root = document.documentElement;
root.style.setProperty('--tex-matte', TEXTURES.matte);
root.style.setProperty('--tex-brushed', TEXTURES.brushed);

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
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

// Hairline rings that run outwards from an element: the shock of a stamp.
function shock(el, n = 2, { scale = 2.4, step = 0.45, gap = 90, dur = 700, radius = '50%' } = {}) {
  if (!el || reduceMotion.matches) return;
  for (let i = 0; i < n; i++) {
    const r = document.createElement('i');
    r.className = 'shock';
    r.setAttribute('aria-hidden', 'true');
    r.style.setProperty('--s', String(scale + i * step));
    r.style.borderRadius = radius;
    r.style.animationDuration = `${dur}ms`;
    r.style.animationDelay = `${i * gap}ms`;
    el.appendChild(r);
    setTimeout(() => r.remove(), dur + i * gap + 60);
  }
}

function countUp(el, to) {
  if (reduceMotion.matches || to <= 0) {
    el.textContent = String(to);
    return;
  }
  el.textContent = '0';
  new Spring(0, {
    response: 0.9,
    bounce: 0,
    precision: 0.3,
    onUpdate: (v) => { el.textContent = String(Math.round(v)); },
  }).to(to);
}

// ── Physics ───────────────────────────────────────────────────────────────
// Everything that moves runs on springs (js/spring.js): it keeps its
// momentum when interrupted and settles like a physical object.

// Pressable controls sink under the finger and spring back when released.
const PRESSABLE = '.seal, .btn, .btn-quiet, .pick, .catchup, .add, .icon-btn, .status, .toggle, .ladder li';
const pressDepth = (el) => (el.matches('.seal') ? 0.86 : el.matches('.status, .add, .ladder li, .toggle') ? 0.985 : 0.95);

function pressSpring(el) {
  if (!el._press) {
    el._press = new Spring(1, {
      response: 0.32,
      bounce: 0.42,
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
  pressSpring(el).config(0.2, 0).to(pressDepth(el));
}, { passive: true });
const unpress = () => {
  if (!pressed) return;
  pressSpring(pressed).config(0.36, 0.45).to(1);
  pressed = null;
};
document.addEventListener('pointerup', unpress, { passive: true });
document.addEventListener('pointercancel', unpress, { passive: true });

// A blow that makes something shudder and come to rest: a fast, lightly
// damped spring struck sideways.
function shake(el, strength = 1) {
  if (!el || reduceMotion.matches) return;
  if (!el._shake) {
    el._shake = new Spring(0, {
      response: 0.13,
      bounce: 0.62,
      precision: 0.05,
      onUpdate: (v) => { el.style.translate = Math.abs(v) < 0.05 ? '' : `${v.toFixed(2)}px 0`; },
    });
  }
  el._shake.kick(-520 * strength);
}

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

function briefing(snap) {
  const n = state.habits.length;
  if (!n) return 'Legen Sie Ihr erstes Ritual an. Die Karte beginnt zu zählen, sobald Sie es halten.';
  const open = state.habits.filter((h) => !snap.habits[h.id].todayDone).length;
  if (open === 0) return 'Alle Rituale für heute sind erfüllt.';
  if (open === n) return n === 1 ? 'Heute steht ein Ritual an.' : `Heute stehen ${word(n)} Rituale an.`;
  return open === 1 ? 'Noch ein Ritual ist offen.' : `Noch ${word(open)} Rituale sind offen.`;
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

  $('#today-date').textContent = formatLong(today);
  $('#today-date').dateTime = today;
  $('#greeting').textContent = greeting();
  $('#briefing').textContent = briefing(snap);

  mainCard.update({
    tier: snap.card.tier,
    name: state.profile.name,
    since: memberSince(state.profile.since),
    streak: snap.card.count,
    best: bestRun(dayCompleteFn(state.habits), today, firstDayOf(state.habits)),
  });
  const total = state.habits.length;
  const doneToday = state.habits.filter((h) => snap.habits[h.id].todayDone).length;
  mainCard.charge(total ? doneToday / total : 0);

  renderStatus(snap);
  renderRisk(snap);
  renderList(snap);
}

function renderStatus(snap) {
  const c = snap.card;
  const p = tierProgress(c.count);
  $('#status-now').textContent = TIERS[p.idx].name;
  $('#status-fill').style.setProperty('--p', p.ratio);

  // the next card's colour bleeds into the track as it comes within reach
  const btn = $('#open-status');
  let text;
  if (p.next === null) {
    $('#status-next').textContent = '';
    btn.classList.remove('is-close');
    text = 'Höchste Stufe. Darüber gibt es nichts.';
  } else {
    const next = TIERS[p.next].name;
    $('#status-next').textContent = next;
    btn.style.setProperty('--next-ink', TIERS[p.next].ink);
    btn.classList.toggle('is-close', p.remaining <= 3);
    if (p.remaining === 1 && !c.todayDone && !c.yesterdayOpen && state.habits.length) {
      text = `${next} ist heute erreichbar.`;
    } else if (p.remaining === 1 && c.todayDone && !c.atRisk) {
      text = `Morgen erreichen Sie ${next}.`;
    } else {
      text = `Noch ${days(p.remaining)} bis ${next}.`;
    }
  }
  $('#status-text').innerHTML = '';
  const span = document.createElement('span');
  span.textContent = text;
  const more = document.createElement('span');
  more.className = 'more';
  more.textContent = 'Alle Stufen';
  $('#status-text').append(span, more);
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
      <span class="pips" aria-hidden="true">${'<i class="pip"></i>'.repeat(MAX_TIER)}</span>
      <span class="ritual-tier"></span>
      <span class="notches" aria-hidden="true">${'<i class="notch"></i>'.repeat(7)}</span>
    </div>
    <button class="catchup" type="button" data-action="catchup" hidden></button>`;
  return li;
}

function updateRow(li, h, s) {
  const yesterday = addDays(today, -1);
  li.style.setProperty('--hink', TIERS[s.tier].ink);
  li.classList.toggle('is-done', s.todayDone);

  $('.ritual-name', li).textContent = h.name;
  $('.ritual-main', li).setAttribute('aria-label', `${h.name}: ${days(s.count)} in Folge, Details öffnen`);
  setOdometer($('.ritual-streak', li), s.count, 1);

  const seal = $('.seal', li);
  seal.setAttribute('aria-pressed', String(s.todayDone));
  seal.setAttribute('aria-label', `${h.name} heute erledigt`);

  li.querySelectorAll('.pip').forEach((p, i) => p.classList.toggle('on', i < s.tier));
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
  tickClocks();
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
    if (dayDone) setTimeout(() => mainCard.impulse({ y: -260, lift: 0.3 }), 120);
    setTimeout(() => runCeremonies(queue), reduceMotion.matches ? 0 : 650);
  } else if (cardRescued) {
    setTimeout(() => {
      feedback.rescue();
      mainCard.sweep();
      mainCard.impulse({ y: -300, ry: 120, lift: 0.3 });
      announce('Serie gerettet', days(after.card.count), `Serie gerettet. ${days(after.card.count)}.`);
    }, 260);
  } else if (dayDone) {
    // the card is thrown up and comes down hard: the day is complete. The
    // blow lands when the spring carries it back through rest.
    setTimeout(() => {
      mainCard.impulse({ y: -1050, rx: 230, lift: 0.9 }, {
        onLand: () => {
          feedback.dayComplete();
          mainCard.sweep();
          shake($('.layout'));
          const pick = TURNDOWN[Math.floor(Math.random() * TURNDOWN.length)];
          if (after.card.atRisk) announce('Heute vollzählig', 'Gestern offen', 'Heute vollzählig. Gestern fehlt noch.');
          else announce('Vollzählig', `Tag ${after.card.count}`, pick(after.card.count));
        },
      });
    }, 160);
  } else {
    // each check nudges the card from below, a little harder each time
    const n = state.habits.filter((x) => x.log[today] === true).length;
    setTimeout(() => mainCard.impulse({ y: -170 - n * 40, lift: 0.18 }), 90);
    if (habitRescued) {
      setTimeout(() => {
        feedback.rescue();
        showNote(`${h.name}: Serie gerettet.`);
      }, 220);
    }
  }
}

// The chain reaction of a check: the seal is struck, a shock runs out of it,
// the row floods with the tier's colour, the dotted leader burns through to
// a solid line and the streak jumps.
function fire(li, isToday) {
  const origin = isToday ? $('.seal', li) : $('.catchup', li);
  if (origin && !reduceMotion.matches) {
    const o = origin.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    li.style.setProperty('--ox', `${o.left + o.width / 2 - r.left}px`);
    li.style.setProperty('--oy', `${o.top + o.height / 2 - r.top}px`);
  }
  replay(li, 'is-firing', 900);
  if (isToday) {
    // the stamp: driven in, then sprung back up past its rest
    const seal = $('.seal', li);
    const sp = pressSpring(seal);
    sp.config(0.38, 0.5);
    sp.value = Math.min(sp.value, 0.8);
    sp.to(1, 9);
    shock(seal, 2);
  }
  replay($('.ritual-streak', li), 'punch', 700);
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
    sub.textContent = habit ? `${habit.name} · ${days(c.count)} in Folge` : `${to.tone} · ${days(c.count)} in Folge`;
    sub.className = 'label ceremony-sub';
    line.textContent = to.line;
    ok.textContent = habit ? 'Weiter' : 'Karte entgegennehmen';

    // one stone per tier above Guest; the new one is set during the reveal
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

    // The old card trembles while its edge charges up, then turns over and
    // comes back as the new one in a flood of its colour.
    (async () => {
      await wait(850);
      card.charge(1);
      card.tremble(820);
      feedback.tension(reduceMotion.matches ? 0 : 820);
      await wait(820);
      // the card gives: it is flung round once, comes back as the new one
      // and lands in a flood of its colour
      card.flip({
        velocity: 1500,
        onHalf: () => card.update({ ...data, tier: c.to, streak: c.count }),
        onFull: () => {
          const r = object.getBoundingClientRect();
          el.style.setProperty('--fx', `${r.left + r.width / 2}px`);
          el.style.setProperty('--fy', `${r.top + r.height / 2}px`);
          el.classList.add('is-bang');
          feedback.upgrade();
          shock(object, 3, { scale: 1.06, step: 0.06, gap: 90, dur: 650, radius: '4.6% / 7.3%' });
          shake($('.ceremony-inner', el), 1.3);
          card.impulse({ y: 200, lift: -0.4 });
          setTimeout(() => card.sweep(), 500);
        },
      });
      await wait(1100);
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
    setTimeout(() => ok.focus({ preventScroll: true }), reduceMotion.matches ? 0 : 3200);
  });
}

// ── Sheets ────────────────────────────────────────────────────────────────

// Sheets ride on a spring: they rise with a little give, follow the finger
// when pulled down, and leave with the speed they were thrown at.
const isPhone = () => matchMedia('(max-width: 699px)').matches;

function sheetSpring(d) {
  if (!d._spring) {
    d._spring = new Spring(0, {
      response: 0.44,
      bounce: 0.14,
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

function openSheet(id) {
  const d = document.getElementById(id);
  const sp = sheetSpring(d);
  d._closeAt = 0;
  d.classList.remove('is-closing');
  if (!d.open) {
    d.showModal();
    sp.set(isPhone() ? d.offsetHeight : 48);
  }
  sp.config(0.44, 0.14).to(0);
  return d;
}

function closeSheet(d, velocity = 0) {
  if (!d.open || d._closeAt) return;
  const h = isPhone() ? d.offsetHeight : 48;
  d._closeAt = h;
  d.classList.add('is-closing');
  sheetSpring(d).config(0.34, 0).to(h + 24, velocity);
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
      sheetSpring(d).config(0.44, 0.2).to(0, speed);
    }
  };
  d.addEventListener('touchend', end);
  d.addEventListener('touchcancel', end);
}

document.querySelectorAll('dialog.sheet').forEach((d) => {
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
  TIERS.forEach((t, i) => {
    const li = document.createElement('li');
    const status = i < c.tier ? 'is-reached' : i === c.tier ? 'is-current' : 'is-locked';
    li.className = status;
    li.innerHTML = `<div></div><div>
      <div class="ladder-name"><span></span><span class="label"></span></div>
      <p class="ladder-tone"><i></i><span></span></p>
      <p class="ladder-line"></p>
      <p class="label ladder-state"></p></div>`;
    const mini = createCard(li.firstElementChild, { interactive: false });
    mini.update({ tier: i, name: state.profile.name, since: memberSince(state.profile.since), streak: t.days });
    li.querySelector('.ladder-name span').textContent = t.name;
    li.querySelector('.ladder-name .label').textContent = t.label;
    li.querySelector('.ladder-tone span').textContent = t.tone;
    li.style.setProperty('--tone-ink', t.ink);
    li.style.setProperty('--tone-a', t.base[0]);
    li.style.setProperty('--tone-b', t.base[1]);
    li.querySelector('.ladder-line').textContent = t.line;
    li.querySelector('.ladder-state').textContent =
      status === 'is-current' ? 'Ihre Stufe' : status === 'is-reached' ? 'Erreicht' : `Noch ${days(t.days - c.count)}`;
    list.appendChild(li);
  });
  const hint = $('#sheet-status .sheet-hint');
  hint.innerHTML = `Ihre Karte zählt Tage, an denen Sie <em>alle</em> Rituale erfüllt haben. Jedes Ritual sammelt zusätzlich eigene Stufen. Ihre Bestmarke: <em>${days(best)}</em>.`;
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
