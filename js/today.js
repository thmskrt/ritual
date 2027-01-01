import { $, ICON, h, play, sortable, toast } from './ui.js';
import { app, changed, habit } from './state.js';
import { dayScore, isWeekly, progress, setCheck } from './days.js';
import { keyed, taskRow } from './view.js';
import { openTask } from './task.js';
import { editTask, newTask } from './edit.js';
import { findPicture } from './picture-sheet.js';
import { openSettings } from './settings.js';
import { feedback } from './sound.js';

// ── Today ─────────────────────────────────────────────────────────────────
// Everything that should be done today, one below the other; what belongs to
// the week stands apart.

let editing = false;
const rows = new Map();

// A tick, with the sound climbing as the day fills; the last one celebrates.
export function celebrate(before) {
  const now = dayScore(app.state.habits, app.today);
  if (now === 1 && before !== 1) {
    feedback.dayComplete();
    [...document.querySelectorAll('#daily .ring')].forEach((r, i) => play(r, [{ scale: 1 }, { scale: 1.3, offset: 0.25 }, { scale: 1 }], 0.7, 0.25, { delay: 260 + i * 70 }));
    return true;
  }
  return false;
}
export const todayScore = () => dayScore(app.state.habits, app.today);

export function tick(t, key, on) {
  const before = todayScore();
  setCheck(t, key, on);
  changed();
  if (!on) return feedback.uncheck();
  if (celebrate(before)) return;
  const daily = app.state.habits.filter((x) => !isWeekly(x));
  feedback.check(daily.filter((x) => progress(x, key) >= 1).length, daily.length);
}

function onRing(t) {
  if (editing) return;
  if (t.goal || t.items) return openTask(t, app.today);
  tick(t, app.today, !t.log[app.today]);
}

function make(t) {
  const row = taskRow(t, {
    onopen: (x) => (editing ? editTask(x) : openTask(x, app.today)),
    onring: onRing,
    onfind: (x) => findPicture(x.id, x.name),
  });
  row.el.prepend(h('button.row-del', { 'aria-label': 'Löschen', html: ICON.minus, onclick: () => remove(t.id) }));
  row.el.append(h('span.grip', { html: ICON.grip, 'aria-hidden': 'true' }));
  rows.set(t.id, row);
  return { el: row.el, update: (x) => row.update(x, app.today) };
}

export function remove(id) {
  const list = app.state.habits;
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [gone] = list.splice(i, 1);
  feedback.uncheck();
  changed();
  toast(`${gone.name} gelöscht`, () => { list.splice(Math.min(i, list.length), 0, gone); changed(); });
}

function setEditing(on) {
  editing = on;
  $('#today').classList.toggle('is-editing', on);
  $('#edit').textContent = on ? 'Fertig' : 'Bearbeiten';
  feedback.soft();
}

export function initToday() {
  const daily = keyed($('#daily'), make);
  const weekly = keyed($('#weekly'), make);
  $('#edit').addEventListener('click', () => setEditing(!editing));
  $('#new-task').addEventListener('click', () => newTask());
  $('#empty-new').addEventListener('click', () => newTask());
  $('#open-settings').addEventListener('click', () => openSettings());
  const sort = (ids) => {
    const set = new Set(ids);
    const list = app.state.habits;
    const queue = ids.map(habit);
    app.state.habits = list.map((x) => (set.has(x.id) ? queue.shift() : x));
    changed();
  };
  sortable($('#daily'), sort);
  sortable($('#weekly'), sort);
  return () => {
    const all = app.state.habits;
    const week = all.filter(isWeekly);
    const day = all.filter((x) => !isWeekly(x));
    daily(day);
    weekly(week);
    $('#week-part').hidden = !week.length;
    $('#empty').hidden = all.length > 0;
    $('#edit').hidden = !all.length && !editing;
  };
}
