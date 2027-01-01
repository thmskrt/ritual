import { $, closePage, createRing, h, pagesOpen, play, toast } from './ui.js';
import { app, changed, repaint, watch } from './state.js';
import { blankState, load, newId, save } from './store.js';
import { seedLists } from './items.js';
import { migrate } from './migrate.js';
import { starters } from './foods.js';
import { msUntilMidnight, todayKey } from './dates.js';
import { keepOnly, loadPictures } from './pictures.js';
import { configureFeedback, feedback } from './sound.js';
import { initToday } from './today.js';
import { initHistory } from './history.js';
import { taskVisual } from './view.js';
import { pasteInto } from './picture-sheet.js';

// ── The two tabs ──────────────────────────────────────────────────────────

let paintToday = null;
let paintHistory = null;
let tab = 'today';

function show(next, animate = true) {
  if (next === 'history' && tab !== next) paintHistory.toToday();
  const same = tab === next;
  tab = next;
  for (const id of ['today', 'history']) $(`#${id}`).hidden = id !== tab;
  document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
  $('.tabbar').dataset.on = tab;
  if (tab === 'history') paintHistory();
  if (same) $(`#${tab}`).scrollTo({ top: 0, behavior: 'smooth' });
  else if (animate) play($(`#${tab}`), [{ opacity: 0 }, { opacity: 1 }], 0.3);
}

function start() {
  const { state } = app;
  configureFeedback(state.settings);
  seedLists(state, app.today, newId);
  migrate(state, newId);
  paintToday = initToday();
  paintHistory = initHistory();
  watch(paintToday);
  watch(() => { if (tab === 'history') paintHistory(); });
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { feedback.soft(); show(b.dataset.tab); }));
  changed();
  $('#app').hidden = false;
  show('today', false);
  const mine = () => new Set([...app.state.habits.flatMap((x) => [x.id, ...(x.items ?? []).map((i) => i.id)]), ...app.state.foods.map((f) => f.id)]);
  loadPictures().then(async () => { await keepOnly(mine()); repaint(); });
}

// ── The very first time ───────────────────────────────────────────────────

const OFFERS = [
  { name: 'Supplements', items: [['Kreatin', 5, 'g'], ['Vitamin D3', 2000, 'I.E.'], ['Magnesium', 300, 'mg']] },
  { name: 'Wasser', goal: { target: 3, step: 0.3, unit: 'l', label: 'Glas' } },
  { name: 'Protein', food: true, eaten: {}, goal: { target: 150, step: 25, unit: 'g' } },
  { name: 'Training', week: 4 },
  { name: 'Miswak' },
  { name: 'Lesen', goal: { target: 20, step: 5, unit: 'Seiten' } },
  { name: 'Meditation' },
];

function welcome() {
  configureFeedback({ sound: true, haptics: true });
  const picked = new Set(['Supplements', 'Wasser', 'Protein', 'Training']);
  $('#offers').append(...OFFERS.map((o) => {
    const ring = createRing('green');
    ring.set(picked.has(o.name) ? 1 : 0, false);
    const b = h('button.row', { 'aria-pressed': picked.has(o.name), onclick: () => {
      const on = !picked.has(o.name);
      picked[on ? 'add' : 'delete'](o.name);
      ring.set(on ? 1 : 0);
      b.setAttribute('aria-pressed', on);
      on ? feedback.check(picked.size, OFFERS.length) : feedback.uncheck();
    } }, h('span.row-pic', taskVisual(o.items ? { ...o, items: null } : o, app.today)), h('span.row-text', h('b', o.name)), ring.el);
    return b;
  }));
  $('#begin').addEventListener('click', () => {
    app.state = blankState(app.today);
    app.state.onboarded = true;
    app.state.habits = OFFERS.filter((o) => picked.has(o.name)).map((o) => ({
      ...structuredClone(o), id: newId(), createdAt: app.today, log: {}, ...(o.items ? { taken: {}, items: o.items.map(([name, n, unit]) => ({ id: newId(), name, dose: { n, unit } })) } : {}),
    }));
    app.state.foods = starters(newId);
    save(app.state);
    feedback.check(1, 1);
    $('#welcome').hidden = true;
    start();
  });
  $('#welcome').hidden = false;
}

// ── A new day ─────────────────────────────────────────────────────────────

function checkDay() {
  const now = todayKey();
  if (now === app.today) return;
  app.today = now;
  if (!app.state?.onboarded || !paintToday) return;
  if (pagesOpen()) closePage();
  paintHistory.toToday();
  repaint();
}
(function atMidnight() { setTimeout(() => { checkDay(); atMidnight(); }, msUntilMidnight() + 500); })();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });

document.addEventListener('ritual:full', () => toast('Der Speicher ist voll. Neues wird nicht gesichert.'));
document.addEventListener('paste', (e) => {
  const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
  if (file) { e.preventDefault(); pasteInto(file); }
});

app.state = load();
if (app.state?.onboarded) start();
else welcome();

// Only as a top-level page: embedded frames (previews, sandboxes) may not run workers.
const topLevel = (() => { try { return window.self === window.top; } catch { return false; } })();
if (topLevel && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !(/^(localhost|127\.)/.test(location.hostname) && !location.search.includes('sw'))) {
  // look for a new version on every start and every return to the app
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  // A new version shows at once while nobody has touched the app yet, and
  // otherwise as soon as it is put away or opened again.
  let known = Boolean(navigator.serviceWorker.controller);
  let waiting = false;
  let touched = false;
  const show = () => { if (waiting && (document.hidden || !touched) && !document.querySelector('dialog[open]')) location.reload(); };
  document.addEventListener('pointerdown', () => { touched = true; }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) touched = false; show(); });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!known) { known = true; return; }
    waiting = true;
    show();
  });
}

// App feel: Safari ignores user-scalable=no, so pinch zoom is stopped here,
// and long presses outside text fields open no context menu.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
