import { ICON, createRing, h, num, play } from './ui.js';
import { iconSVG, habitIcon } from './icons.js';
import { picture } from './pictures.js';
import { standIn, shotURL, isWater } from './products.js';
import { isWeekly, progress, weekCount } from './days.js';
import { doseText, nextItem } from './items.js';

// ── What several pages show alike ─────────────────────────────────────────

// each kind of task has its colour
export const toneOf = (x) => (x.food ? 'pink' : isWeekly(x) ? 'amber' : isWater(x) ? 'blue' : 'green');

// Litres are written small, as on every bottle.
export const unitText = (u) => (/^l$/i.test(u) ? 'l' : u);
export const withUnit = (n, unit) => `${num(n)}${unit ? `\u00a0${unitText(unit)}` : ''}`;

// The picture of a task, list entry or food. onfind is called when there is
// none yet and the magnifier is tapped.
export function visual(id, kind, { icon, onfind, name = '' } = {}) {
  const own = picture(id);
  if (own) return h(`span.visual${own.isCut ? '' : '.is-photo'}`, h('img', { src: own.url, alt: '', draggable: false }));
  if (kind === 'dumbbells' || kind === 'miswak') return h('span.visual', h('img', { src: shotURL(kind), alt: '', draggable: false }));
  if (kind === 'symbol') return h('span.visual.is-symbol', { html: iconSVG(icon) });
  return onfind
    ? h('button.visual.is-find', { 'aria-label': `Bild für ${name} suchen`, html: ICON.find, onclick: (e) => { e.stopPropagation(); onfind(); } })
    : h('span.visual.is-find', { html: ICON.find });
}
// changes when the picture to show changes
export const visualKey = (id, kind = '') => `${kind}|${picture(id)?.url ?? ''}`;

// the picture of a list is its own, or that of what comes next
export const pictured = (t, key) => (t.items && !picture(t.id) ? nextItem(t, key) ?? t.items[t.items.length - 1] : t);
export const taskVisual = (t, key, onfind) => {
  const x = pictured(t, key);
  return visual(x.id, x === t ? standIn(t) : 'search', { icon: habitIcon(t), onfind: onfind && (() => onfind(x)), name: x.name });
};

// the line under the name
export function statusOf(t, key) {
  if (isWeekly(t)) return `${weekCount(t, key)} von ${t.week}`;
  if (t.goal) return `${num(t.amount?.[key] ?? 0, t.food ? 0 : 2)} von ${withUnit(t.goal.target, t.goal.unit)}`;
  if (t.items) {
    const it = nextItem(t, key);
    return it ? [it.name, doseText(it.dose)].filter(Boolean).join(', ') : `Alle ${t.items.length}`;
  }
  return doseText(t.dose);
}

// Keeps the nodes of a list and lets those that change place glide there.
// make(item) answers { el, update(item) }.
export function keyed(box, make) {
  const nodes = new Map();
  return (items, { animate = true } = {}) => {
    const before = new Map([...nodes].map(([id, n]) => [id, n.el.getBoundingClientRect().top]));
    const ids = new Set(items.map((x) => x.id));
    for (const [id, n] of nodes) if (!ids.has(id)) { n.el.remove(); nodes.delete(id); }
    items.forEach((x, i) => {
      let n = nodes.get(x.id);
      if (!n) { n = make(x); n.el.dataset.id = x.id; nodes.set(x.id, n); }
      n.update?.(x);
      if (box.children[i] !== n.el) box.insertBefore(n.el, box.children[i] ?? null);
    });
    if (!animate) return;
    for (const [id, n] of nodes) {
      const was = before.get(id);
      if (was === undefined) { if (before.size) play(n.el, [{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], 0.4); continue; }
      const dy = was - n.el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) play(n.el, [{ translate: `0 ${dy}px` }, { translate: '0 0' }], 0.45, 0.12);
    }
  };
}

// A task as a row: picture, name, state, ring.
export function taskRow(t, { onopen, onring, onfind }) {
  const slot = h('span.row-pic');
  const name = h('b');
  const sub = h('small');
  const ring = createRing(toneOf(t));
  const main = h('div.row-main', { role: 'button', tabIndex: 0 }, slot, h('span.row-text', name, sub));
  const knob = h('button.ring-btn', ring.el);
  const el = h('div.row', main, knob);
  let cur = t;
  let shown = '';
  let first = true;
  const open = () => onopen(cur);
  main.addEventListener('click', open);
  main.addEventListener('keydown', (e) => { if (e.target === main && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } });
  knob.addEventListener('click', () => onring(cur, knob));
  return {
    el,
    ring,
    update(x, key) {
      cur = x;
      const p = progress(x, key);
      const k = visualKey(pictured(x, key).id, pictured(x, key).id + standIn(x) + habitIcon(x));
      if (k !== shown) { shown = k; slot.replaceChildren(taskVisual(x, key, onfind)); if (!first) play(slot, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], 0.45, 0.25); }
      name.textContent = x.name;
      const s = statusOf(x, key);
      sub.textContent = s;
      sub.hidden = !s;
      ring.el.dataset.tone = toneOf(x);
      ring.set(p, !first);
      el.classList.toggle('is-done', p >= 1);
      main.setAttribute('aria-label', [x.name, s, p >= 1 ? 'erledigt' : ''].filter(Boolean).join(', '));
      const direct = !x.goal && !x.items;
      knob.setAttribute('aria-label', direct ? `${x.name} ${x.log[key] ? 'zurücknehmen' : 'abhaken'}` : `${x.name} öffnen`);
      first = false;
    },
  };
}
