import { todayKey, addDays, formatLong, formatShort, memberSince, hoursUntilMidnight, weekdayIndex, monthShort } from './dates.js';
import { TIERS, MAX_TIER, tierIndex, tierProgress } from './tiers.js';
import { habitStreak, cardStreak, canToggle, bestRun, totalDone, habitDoneFn, dayCompleteFn, firstDayOf } from './streak.js';
import { load, save, blankState, sanitize, clear, newId } from './store.js';
import { createCard, TEXTURES, rosetteURL } from './card.js';
import { setOdometer } from './odometer.js';
import { feedback, configureFeedback } from './sound.js';

const $ = (sel, root = document) => root.querySelector(sel);
const root = document.documentElement;
root.style.setProperty('--tex-matte', TEXTURES.matte);
root.style.setProperty('--tex-brushed', TEXTURES.brushed);

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion.matches ? Math.min(ms, 30) : ms));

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
  });

  renderStatus(snap);
  renderRisk(snap);
  renderList(snap);
}

function renderStatus(snap) {
  const c = snap.card;
  const p = tierProgress(c.count);
  $('#status-now').textContent = TIERS[p.idx].name;
  $('#status-fill').style.setProperty('--p', p.ratio);

  let text;
  if (p.next === null) {
    $('#status-next').textContent = '';
    text = 'Höchste Stufe. Darüber gibt es nichts.';
  } else {
    const next = TIERS[p.next].name;
    $('#status-next').textContent = next;
    if (p.remaining === 1 && !c.todayDone && !c.yesterdayOpen && state.habits.length) {
      text = `${next} ist heute erreichbar.`;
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
    el.textContent = `Gestern ist noch offen. Ihre Serie von ${daysDat(c.count)} hält bis Mitternacht, danach beginnt sie neu. Tragen Sie unten nach, was fehlt.`;
  } else {
    el.hidden = true;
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
    const hrs = hoursUntilMidnight();
    cu.classList.toggle('is-risk', s.atRisk);
    cu.innerHTML = s.atRisk
      ? `Gestern nachtragen <small>Serie von ${s.count} hält noch ${hrs} Std.</small>`
      : `Gestern nachtragen <small>noch ${hrs} Std. möglich</small>`;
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
  $('#today-count').innerHTML = state.habits.length ? `<b>${done}</b> von ${state.habits.length}` : '';
}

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
  if (!wasDone && key === today && li) {
    const seal = $('.seal', li);
    seal.classList.remove('just');
    void seal.offsetWidth;
    seal.classList.add('just');
  }

  render();

  if (wasDone) {
    feedback.uncheck();
    return;
  }

  feedback.check();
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
      showNote(`Serie gerettet. ${days(after.card.count)}.`);
    }, 260);
  } else if (dayDone) {
    setTimeout(() => {
      feedback.dayComplete();
      mainCard.sweep();
      const pick = TURNDOWN[Math.floor(Math.random() * TURNDOWN.length)];
      showNote(after.card.atRisk ? 'Heute vollzählig. Gestern fehlt noch.' : pick(after.card.count));
    }, 260);
  } else if (habitRescued) {
    setTimeout(() => {
      feedback.rescue();
      showNote(`${h.name}: Serie gerettet.`);
    }, 220);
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

    kicker.dataset.step = 1;
    object.dataset.step = 2;
    title.dataset.step = 3;
    sub.dataset.step = 4;
    line.dataset.step = 5;
    ok.dataset.step = 6;

    object.innerHTML = '<div></div>';
    const card = createCard(object.firstElementChild);
    const data = habit
      ? { name: habit.name, since: memberSince(habit.createdAt), sinceLabel: 'Seit' }
      : { name: state.profile.name, since: memberSince(state.profile.since) };
    card.update({ ...data, tier: Math.min(c.from, c.to - 1), streak: c.count });

    el.hidden = false;
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');

    const inner = object.firstElementChild;
    (async () => {
      await wait(1000);
      inner.classList.add('flip-out');
      await wait(480);
      card.update({ ...data, tier: c.to, streak: c.count });
      inner.classList.remove('flip-out');
      inner.classList.add('flip-in');
      feedback.upgrade();
      await wait(650);
      card.sweep();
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
    setTimeout(() => ok.focus({ preventScroll: true }), reduceMotion.matches ? 0 : 2400);
  });
}

// ── Sheets ────────────────────────────────────────────────────────────────

function openSheet(id) {
  const d = document.getElementById(id);
  if (!d.open) d.showModal();
  return d;
}

document.querySelectorAll('dialog.sheet').forEach((d) => {
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
    if (e.target.closest('[data-close]')) d.close();
  });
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
  if (e.submitter?.value === 'cancel') return dlg.close();
  const name = $('#add-name').value.trim();
  if (!name) return;
  addHabit(name);
  dlg.close();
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
    cells += `<i class="${cls.join(' ')}"></i>`;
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
    $('#sheet-habit').close();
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

setInterval(checkDay, 60_000);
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
