import { $, ICON, h, num } from './ui.js';
import { app } from './state.js';
import { addDays, formatLong, monthName, weekdayIndex } from './dates.js';
import { canChange, dayScore, firstDay, isWeekly, progress } from './days.js';
import { kcalOn } from './foods.js';
import { keyed, statusOf, taskRow } from './view.js';
import { openTask } from './task.js';
import { tick } from './today.js';

// ── Looking back ──────────────────────────────────────────────────────────
// A month at a glance: every day is a ring, as full as the day was. Below is
// the day that is selected.

const R = 15.4;
const LEN = 2 * Math.PI * R;
let month = null;
let day = null;

const mini = (v) => `<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle class="ring-track" cx="18" cy="18" r="${R}"/>${v > 0.004 ? `<circle class="ring-arc" cx="18" cy="18" r="${R}" stroke="url(#g-green)" stroke-dasharray="${(v * LEN).toFixed(1)} ${LEN}" transform="rotate(-90 18 18)"/>` : ''}</svg>`;
const shift = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return d.toISOString().slice(0, 7); };

export function initHistory() {
  const grid = $('#month-grid');
  const list = $('#day-list');
  const go = (n) => { month = shift(month, n); paint(); };
  $('#month-prev').innerHTML = ICON.back;
  $('#month-next').innerHTML = ICON.next;
  $('#month-prev').addEventListener('click', () => go(-1));
  $('#month-next').addEventListener('click', () => go(1));
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-day]');
    if (!b) return;
    day = b.dataset.day;
    paint();
  });
  const rows = new Map();
  const paintRows = keyed(list, (t) => {
    const row = taskRow(t, {
      onopen: (x) => { if (canChange(x, day, app.today)) openTask(x, day); },
      onring: (x) => {
        if (!canChange(x, day, app.today)) return;
        if (x.goal || x.items) openTask(x, day);
        else tick(x, day, !x.log[day]);
      },
    });
    rows.set(t.id, row);
    return { el: row.el, update: (x) => { row.update(x, day); row.el.classList.toggle('is-locked', !canChange(x, day, app.today)); } };
  });

  function paint() {
    const { today, state } = app;
    const all = state.habits;
    const start = firstDay(all, today);
    if (!day || day > today) day = today;
    month ??= today.slice(0, 7);
    $('#month-name').textContent = `${monthName(`${month}-01`)}${month.slice(0, 4) === today.slice(0, 4) ? '' : ` ${month.slice(0, 4)}`}`;
    $('#month-prev').disabled = month <= start.slice(0, 7);
    $('#month-next').disabled = month >= today.slice(0, 7);
    const first = `${month}-01`;
    const cells = Array.from({ length: weekdayIndex(first) }, () => h('span'));
    for (let k = first; k.startsWith(month); k = addDays(k, 1)) {
      const v = k <= today ? dayScore(all, k) : null;
      const n = Number(k.slice(8));
      const b = h(`button.day${k === day ? '.is-picked' : ''}${k === today ? '.is-today' : ''}${v === 1 ? '.is-full' : ''}`, {
        disabled: k > today || k < start,
        'aria-label': `${formatLong(k)}${v === null ? '' : `, ${Math.round(v * 100)} %`}`,
        'aria-pressed': k === day,
        html: `${v === null ? '' : mini(v)}<span>${n}</span>`,
      });
      b.dataset.day = k;
      cells.push(b);
    }
    grid.replaceChildren(...cells);
    $('#day-name').textContent = day === today ? 'Heute' : day === addDays(today, -1) ? 'Gestern' : formatLong(day);
    // a weekly task belongs to the days on which it was done
    const then = all.filter((x) => x.createdAt <= day && (!isWeekly(x) || x.log[day] || canChange(x, day, today)));
    paintRows(then, { animate: false });
    for (const x of then) if (x.food && kcalOn(x, day)) $('small', rows.get(x.id).el).textContent += ` · ${num(kcalOn(x, day))}\u00a0kcal`;
    $('#day-empty').hidden = then.length > 0;
  }
  return Object.assign(paint, { toToday() { day = app.today; month = day.slice(0, 7); } });
}
