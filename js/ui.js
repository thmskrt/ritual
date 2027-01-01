import { Spring, MOTION, springEasing } from './spring.js';
import { feedback } from './sound.js';
import { keyboardHeight, stopNumber } from './keyboard.js';

// ── Small helpers ─────────────────────────────────────────────────────────

export const $ = (sel, root = document) => root.querySelector(sel);
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// h('button.pill', { onclick, 'aria-label': … }, 'Text', node)
export function h(tag, attrs, ...children) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (name === 'button') el.type = 'button';
  if (attrs && (attrs.nodeType || typeof attrs !== 'object' || Array.isArray(attrs))) { children.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list' && k !== 'style' && !k.includes('-')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

// amounts in German: 0,3 · 2 · 10.000
export const num = (n, digits = 2) => n.toLocaleString('de-DE', { maximumFractionDigits: digits });
// a large number field is as wide as its number
export const fit = (input) => { input.style.width = `${Math.max(1, (input.value || input.placeholder).length) * 0.62 + 0.25}em`; };
// reads 0,3 and 0.3 alike, and 10.000 as ten thousand
export function parseNum(text) {
  let t = String(text).trim().replace(/\s/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const v = Number(t);
  return t && Number.isFinite(v) ? v : NaN;
}

const svg = (body, box = 24, extra = '') => `<svg viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
export const ICON = {
  back: svg('<path d="M14.800 4.800 7.600 12l7.200 7.200"/>', 24, 'stroke-width="2.400"'),
  more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="19" cy="12" r="1.900"/></svg>',
  close: svg('<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', 24, 'stroke-width="2.200"'),
  check: svg('<path d="M5.800 12.600l4.100 4.200 8.300-9.700"/>', 24, 'stroke-width="2.800"'),
  find: svg('<circle cx="10.600" cy="10.600" r="6.100"/><path d="m15.200 15.200 4.700 4.700"/>', 24, 'stroke-width="1.900"'),
  glass: '<svg viewBox="0 0 17 22" fill="none" aria-hidden="true"><path d="M1.300 1.300h14.400l-1.500 17.600a2 2 0 0 1-2 1.800H4.800a2 2 0 0 1-2-1.800z" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M3.400 7.600h10.200l-.95 10.300a1 1 0 0 1-1 .9h-6.300a1 1 0 0 1-1-.9z" fill="currentColor"/></svg>',
  minus: svg('<path d="M6.500 12h11"/>', 24, 'stroke-width="2.800"'),
  grip: svg('<path d="M5 8.500h14M5 12h14M5 15.500h14"/>', 24, 'stroke-width="1.700"'),
  camera: svg('<path d="M4.200 8.200h2.700l1.500-2.300h7.200l1.500 2.300h2.700a1.700 1.700 0 0 1 1.700 1.700v7.700a1.700 1.700 0 0 1-1.700 1.700H4.200a1.700 1.700 0 0 1-1.700-1.700V9.900a1.700 1.700 0 0 1 1.700-1.700z"/><circle cx="12" cy="13.400" r="3.400"/>', 24, 'stroke-width="1.900"'),
  next: svg('<path d="M9.500 5.500 16 12l-6.500 6.500"/>', 24, 'stroke-width="2.200"'),
};

// ── Movement ──────────────────────────────────────────────────────────────

export function play(node, frames, response = MOTION.smooth.response, bounce = 0, opts = {}) {
  if (reduceMotion.matches || !node.animate) return null;
  const { easing, duration } = springEasing(response, bounce);
  return node.animate(frames, { duration: duration * 1000, easing, fill: 'backwards', ...opts });
}

// Everything that can be pressed gives way under the finger.
const PRESSABLE = 'button, .row-main, a.pill';
let pressed = null;
const pressSpring = (el) => (el._press ??= new Spring(1, {
  ...MOTION.soft,
  precision: 0.0005,
  onUpdate: (v) => { el.style.scale = Math.abs(v - 1) < 0.0005 ? '' : v.toFixed(4); },
}));
let wait = 0;
const giveWay = (el) => pressSpring(el).config(0.2, 0).to(el.matches('.row-main, .row, .big-btn') ? 0.975 : 0.92);
const release = (e) => {
  if (!pressed) return;
  const el = pressed;
  pressed = null;
  // a quick tap is still seen, the start of a scroll is not
  if (wait) {
    clearTimeout(wait);
    wait = 0;
    if (e.type !== 'pointerup') return;
    giveWay(el);
    setTimeout(() => pressSpring(el).config(0.42, 0.28).to(1), 70);
    return;
  }
  pressSpring(el).config(0.42, 0.28).to(1);
};
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(PRESSABLE);
  if (!el || el.disabled || el.closest('.no-press')) return;
  pressed = el;
  // in a list the finger may be about to scroll
  if (e.pointerType === 'touch' && el.closest('.screen, .page-body, .sheet-body') && !el.matches('.big-btn, .plus')) wait = setTimeout(() => { wait = 0; giveWay(el); }, 60);
  else giveWay(el);
}, { passive: true });
document.addEventListener('pointerup', release, { passive: true });
document.addEventListener('pointercancel', release, { passive: true });


// A number that runs to its new value.
export function createNumber(el, format = (v) => num(Math.round(v), 0)) {
  const sp = new Spring(0, { response: 0.55, bounce: 0, precision: 0.004, onUpdate: (v) => { el.textContent = format(v); } });
  return {
    set(v, animate) {
      if (v === sp.target && el.textContent) return;
      if (!animate) return sp.set(v);
      sp.to(v);
      play(el, [{ scale: 1.13 }, { scale: 1 }], 0.5, 0.35);
    },
  };
}

// ── The ring ──────────────────────────────────────────────────────────────
// Every task shows its state the same way: a ring in its colour that fills,
// springs past the mark, and closes into a tick.

const R = 15.4;
const LEN = 2 * Math.PI * R;
export function createRing(tone) {
  const el = h('span.ring', { 'aria-hidden': 'true' });
  el.dataset.tone = tone;
  el.innerHTML = `<svg viewBox="0 0 36 36" fill="none"><circle class="ring-track" cx="18" cy="18" r="${R}"/><circle class="ring-arc" cx="18" cy="18" r="${R}" stroke="url(#g-${tone})" transform="rotate(-90 18 18)"/></svg><span class="ring-done">${ICON.check}</span>`;
  const arc = $('.ring-arc', el);
  const done = $('.ring-done', el);
  let full = false;
  const paint = (v) => {
    const c = Math.max(0, Math.min(1, v));
    arc.style.strokeDasharray = `${(c * LEN).toFixed(2)} ${LEN}`;
    arc.style.opacity = c < 0.004 ? 0 : 1;
  };
  const sp = new Spring(0, { response: 0.7, bounce: 0.3, precision: 0.001, onUpdate: paint });
  paint(0);
  return {
    el,
    set(v, animate = true) {
      const now = v >= 1;
      if (v !== sp.target) animate ? sp.to(v) : sp.set(v);
      if (now === full) return;
      full = now;
      el.classList.toggle('is-done', now);
      if (now && animate) {
        play(done, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], 0.5, 0.42, { delay: 180 });
        play(el, [{ scale: 1 }, { scale: 1.22, offset: 0.2 }, { scale: 1 }], 0.7, 0.2, { delay: 180 });
      }
    },
  };
}

// ── The bar ───────────────────────────────────────────────────────────────
// Large and alive: it shoots forward and settles, the new part lights up,
// and a full bar sends a gleam along its whole length.

export function createBar(tone) {
  const fill = h('span.bar-fill');
  const marks = h('span.bar-marks');
  const el = h('div.bar', { 'aria-hidden': 'true' }, fill, marks);
  el.dataset.tone = tone;
  const sp = new Spring(0, {
    response: 0.62,
    bounce: 0.36,
    precision: 0.0006,
    onUpdate: (v) => {
      const c = Math.max(0, Math.min(1, v));
      fill.style.width = c < 0.001 ? '0' : `max(var(--bar-h), ${(c * 100).toFixed(2)}%)`;
      // squashed a little while it is moving fast
      el.style.setProperty('--squash', (1 - Math.min(0.16, Math.abs(sp?.velocity ?? 0) * 0.035)).toFixed(3));
    },
  });
  sp.set(0);
  return {
    el,
    // cuts: where one thing eaten ends and the next begins, 0…1
    set(v, { animate = true, cuts = [] } = {}) {
      const before = sp.target;
      const to = Math.min(1, v);
      marks.replaceChildren(...cuts.filter((c) => c > 0.02 && c < 0.985).map((c) => h('i', { style: `left:${(c * 100).toFixed(2)}%` })));
      if (to === before) return;
      if (!animate) return sp.set(to);
      sp.to(to);
      if (to > before) {
        const glow = h('span.bar-new', { style: `left:${before * 100}%;width:${(to - before) * 100}%` });
        el.append(glow);
        setTimeout(() => glow.remove(), 1100);
      }
      if (to >= 1 && before < 1) {
        el.classList.remove('is-full');
        void el.offsetWidth;
        el.classList.add('is-full');
      }
    },
  };
}

// "+27 g" rising from where the finger was
export function rise(from, text, tone, { x = 0.5 } = {}) {
  if (reduceMotion.matches) return;
  const r = from.getBoundingClientRect();
  const el = h('span.rise', { 'aria-hidden': 'true' }, text);
  el.dataset.tone = tone;
  el.style.left = `${r.left + r.width * x}px`;
  el.style.top = `${r.top}px`;
  document.body.append(el);
  el.animate([
    { transform: 'translate(-50%, 0) scale(.7)', opacity: 0 },
    { transform: 'translate(-50%, -26px) scale(1.08)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%, -38px) scale(1)', opacity: 1, offset: 0.6 },
    { transform: 'translate(-50%, -62px) scale(.96)', opacity: 0 },
  ], { duration: 1000, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = () => el.remove();
}

// ── Filling up ────────────────────────────────────────────────────────────
// The product itself is the gauge: grey where it is still to come, in colour
// up to the level, and the surface sloshes when something is added.

export function createVessels(src, count) {
  const el = h('div.vessels');
  const all = Array.from({ length: count }, () => {
    const colour = h('img.v-colour', { src, alt: '', draggable: false });
    const v = { colour, el: h('div.vessel', h('img.v-ghost', { src, alt: '', draggable: false }), colour), level: 0 };
    const draw = () => {
      const top = (1 - Math.max(0, Math.min(1, v.sp.value))) * 100;
      if (top >= 99.9 || top <= 0.1) { colour.style.clipPath = top <= 0.1 ? 'none' : 'inset(100% 0 0 0)'; return; }
      const a = v.slosh.value * 2.4;
      const t = performance.now() / 150;
      const pts = [];
      for (let i = 0; i <= 14; i++) pts.push(`${((i / 14) * 100).toFixed(1)}% ${(top + Math.sin(i / 2.1 + t) * a).toFixed(2)}%`);
      colour.style.clipPath = `polygon(${pts.join(',')},100% 100%,0 100%)`;
    };
    v.sp = new Spring(0, { response: 0.9, bounce: 0.16, precision: 0.0008, onUpdate: () => v.slosh && draw() });
    v.slosh = new Spring(0, { response: 2.2, bounce: 0, precision: 0.004, onUpdate: draw });
    draw();
    el.append(v.el);
    return v;
  });
  el.style.setProperty('--n', count);
  return {
    el,
    set(p, animate = true) {
      all.forEach((v, i) => {
        const to = Math.max(0, Math.min(1, p * count - i));
        if (to === v.sp.target) return;
        if (!animate) return v.sp.set(to);
        v.sp.to(to);
        if (!reduceMotion.matches) v.slosh.set(1).to(0);
      });
    },
  };
}

// Water without a picture of its own: the page fills up instead.
export function createTide() {
  const wave = (cls) => `<svg class="${cls}" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20 Q75 0 150 20 T300 20 T450 20 T600 20 T750 20 T900 20 T1050 20 T1200 20 V41 H0Z"/></svg>`;
  const el = h('div.tide', { 'aria-hidden': 'true', html: `${wave('tide-back')}${wave('tide-front')}<div class="tide-body"></div>` });
  const sp = new Spring(0, { response: 1, bounce: 0.2, precision: 0.0006, onUpdate: (v) => el.style.setProperty('--level', Math.max(0, v).toFixed(4)) });
  const swell = new Spring(0, { response: 2.4, bounce: 0, precision: 0.004, onUpdate: (v) => el.style.setProperty('--swell', (0.32 + v * 0.9).toFixed(3)) });
  sp.set(0);
  swell.set(0);
  return {
    el,
    set(p, animate = true) {
      const to = Math.max(0, Math.min(1, p));
      if (to === sp.target) return;
      if (!animate) return sp.set(to);
      sp.to(to);
      if (!reduceMotion.matches) swell.set(1).to(0);
    },
  };
}

// ── A word at the bottom, with a way back ─────────────────────────────────

let toastTimer = 0;
export function toast(text, undo) {
  $('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = h('div.toast', { role: 'status' }, h('span', text), undo && h('button', { onclick: () => { el.remove(); undo(); } }, 'Rückgängig'));
  (document.querySelector('dialog[open]') ?? document.body).append(el);
  play(el, [{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], 0.45, 0.2);
  toastTimer = setTimeout(() => {
    const out = play(el, [{ opacity: 1 }, { opacity: 0 }], 0.4, 0, { fill: 'forwards' });
    if (out) out.onfinish = () => el.remove();
    else el.remove();
  }, undo ? 4200 : 2600);
}

// ── Pages ─────────────────────────────────────────────────────────────────
// Slide in from the right over the one before; a swipe from the left edge
// takes them back out, following the finger.

const stack = [];
const under = () => stack[stack.length - 1]?.el ?? $('#tabs');
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function openPage({ title, label, action, build }) {
  if (stack.some((p) => p.closing)) return null;
  const below = under();
  const body = h('div.page-body');
  const head = h('header.page-head',
    h('button.round', { 'aria-label': 'Zurück', onclick: () => closePage(page), html: ICON.back }),
    h('h1.page-title', title),
    action ? h('button.round', { 'aria-label': action.label, onclick: action.run, html: action.icon ?? ICON.more }) : h('span.round.is-empty'));
  const el = h('section.page', { role: 'dialog', 'aria-label': label ?? title }, head, body);
  const page = { el, body, closing: false, setTitle: (t) => { $('.page-title', el).textContent = t; } };
  page.sp = new Spring(1, {
    response: 0.46,
    bounce: 0,
    precision: 0.001,
    onUpdate: (v) => {
      const c = Math.max(0, v);
      el.style.transform = c < 0.0005 ? '' : `translateX(${(c * 100).toFixed(3)}%)`;
      below.style.transform = c > 0.9995 ? '' : `translateX(${((1 - c) * -24).toFixed(3)}%)`;
      below.style.filter = c > 0.9995 ? '' : `brightness(${(0.55 + 0.45 * c).toFixed(3)})`;
      if (page.closing && c > 0.985) finish();
    },
  });
  let over = false;
  function finish() {
    if (over) return;
    over = true;
    page.sp.set(1);
    page.stop?.();
    el.remove();
    below.inert = false;
    stack.splice(stack.indexOf(page), 1);
    page.focus?.focus?.({ preventScroll: true });
  }
  page.finish = finish;
  page.focus = document.activeElement;
  page.stop = build(body, page);
  $('#pages').append(el);
  stack.push(page);
  below.inert = true;
  page.sp.set(1);
  page.sp.to(0);
  edgeSwipe(page);
  // the system's back button on Android; iOS has its own gesture, above
  if (!isIOS) history.pushState({ depth: stack.length }, '');
  return page;
}

export function closePage(page = stack[stack.length - 1], { velocity, fromHistory = false } = {}) {
  if (!page || page.closing) return;
  page.closing = true;
  document.activeElement?.blur?.();
  if (!isIOS && !fromHistory) history.back();
  page.sp.to(1.02, velocity);
  if (reduceMotion.matches) page.finish();
}
export const pagesOpen = () => stack.length;
if (!isIOS) {
  addEventListener('popstate', () => {
    const open = [...document.querySelectorAll('dialog[open]')].pop();
    if (open) { closeSheet(open); history.pushState({}, ''); return; }
    const top = stack[stack.length - 1];
    if (top && !top.closing) closePage(top, { fromHistory: true });
  });
}

function edgeSwipe(page) {
  let x0 = null;
  let y0 = 0;
  let on = false;
  let last = 0;
  let v = 0;
  let t = 0;
  const { el } = page;
  el.addEventListener('touchstart', (e) => {
    x0 = e.touches.length === 1 && e.touches[0].clientX < 28 && !page.closing ? e.touches[0].clientX : null;
    y0 = e.touches[0].clientY;
    last = x0 ?? 0;
    t = e.timeStamp;
    on = false;
    v = 0;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (x0 === null) return;
    const x = e.touches[0].clientX;
    if (!on) {
      if (Math.abs(e.touches[0].clientY - y0) > 12) { x0 = null; return; }
      if (x - x0 < 8) return;
      on = true;
    }
    e.preventDefault();
    v = 0.6 * v + 0.4 * ((x - last) / Math.max(1, e.timeStamp - t));
    last = x;
    t = e.timeStamp;
    page.sp.set(Math.max(0, (x - x0) / el.offsetWidth));
  }, { passive: false });
  const end = () => {
    if (!on) return;
    on = false;
    const speed = (v * 1000) / el.offsetWidth;
    if (page.sp.value > 0.38 || speed > 0.9) closePage(page, { velocity: Math.max(speed, 0) });
    else page.sp.to(0, speed);
  };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}

// ── Sheets ────────────────────────────────────────────────────────────────
// Rise from the bottom, follow the finger down, and leave with its speed.

export function openSheet({ title, left, right, build, cls = '' }) {
  const body = h('div.sheet-body');
  const d = h(`dialog.sheet${cls}`, { 'aria-label': title },
    h('div.sheet-head',
      left ?? h('button.round', { 'aria-label': 'Schließen', onclick: () => closeSheet(d), html: ICON.close }),
      h('h2.sheet-title', title),
      right ?? h('span.round.is-empty')),
    body);
  document.body.append(d);
  const sp = d._spring = new Spring(0, {
    response: 0.42,
    bounce: 0,
    precision: 0.3,
    onUpdate: (v) => {
      d.style.transform = Math.abs(v) < 0.3 ? '' : `translateY(${v.toFixed(1)}px)`;
      if (d._closeAt && v >= d._closeAt * 0.96) finish();
    },
  });
  function finish() {
    d._closeAt = 0;
    if (!d.isConnected) return;
    d._stop?.();
    d.close();
    d.remove();
  }
  d._finish = finish;
  d.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(d); });
  d.addEventListener('pointerdown', (e) => { d._onBackdrop = e.target === d; });
  d.addEventListener('click', (e) => { if (e.target === d && d._onBackdrop) closeSheet(d); });
  d._stop = build(body, d);
  // a field below must not get the keyboard back when this one closes
  if (document.activeElement?.matches?.('input')) document.activeElement.blur();
  d.showModal();
  sp.set(d.offsetHeight);
  sp.to(0);
  dragDown(d);
  return d;
}

export function closeSheet(d, velocity = 0) {
  if (!d?.open || d._closeAt) return;
  const far = d.offsetHeight + keyboardHeight(d);
  stopNumber();
  document.activeElement?.blur?.();
  d._closeAt = far;
  d.classList.add('is-closing');
  if (reduceMotion.matches) return d._finish();
  d._spring.config(0.36, 0).to(far + 24, velocity);
}

function dragDown(d) {
  const body = $('.sheet-body', d);
  let y0 = 0;
  let last = 0;
  let t = 0;
  let v = 0;
  let dy = 0;
  let armed = false;
  let on = false;
  d.addEventListener('touchstart', (e) => {
    armed = e.touches.length === 1 && !d._closeAt && !e.target.closest('.grip, input, .no-drag') && (body.scrollTop <= 0 || !body.contains(e.target));
    on = false;
    y0 = last = e.touches[0].clientY;
    t = e.timeStamp;
    dy = v = 0;
  }, { passive: true });
  d.addEventListener('touchmove', (e) => {
    if (!armed) return;
    const y = e.touches[0].clientY;
    if (!on) {
      if (y - y0 > 7) { on = true; y0 = y; } else { if (y - y0 < -7) armed = false; return; }
    }
    e.preventDefault();
    const raw = y - y0;
    dy = raw >= 0 ? raw : -Math.sqrt(-raw) * 3;
    v = 0.6 * v + 0.4 * ((y - last) / Math.max(1, e.timeStamp - t));
    last = y;
    t = e.timeStamp;
    d._spring.set(dy);
  }, { passive: false });
  const end = () => {
    if (!on) return;
    on = false;
    const speed = v * 1000;
    if (dy > Math.min(150, d.offsetHeight * 0.28) || speed > 550) { feedback.soft(); closeSheet(d, Math.max(speed, 0)); } else d._spring.to(0, speed);
  };
  d.addEventListener('touchend', end);
  d.addEventListener('touchcancel', end);
}

// ── Sorting by hand ───────────────────────────────────────────────────────
// Rows with a .grip can be dragged to another place among their siblings.

export function sortable(list, onDrop) {
  list.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.grip');
    const row = grip?.closest('[data-id]');
    if (!row || row.parentElement !== list) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    row.classList.add('is-lifted');
    feedback.press();
    let y0 = e.clientY;
    const move = (ev) => {
      let dy = ev.clientY - y0;
      const swap = (other, after) => {
        const a = other.getBoundingClientRect();
        const r = row.getBoundingClientRect();
        const mine = r.top - dy;
        after ? other.after(row) : other.before(row);
        const moved = row.getBoundingClientRect().top - dy - mine;
        y0 += moved;
        dy -= moved;
        play(other, [{ translate: `0 ${after ? r.height : -r.height}px` }, { translate: '0 0' }], 0.35, 0);
        return a;
      };
      const next = row.nextElementSibling;
      const prev = row.previousElementSibling;
      if (next?.dataset.id && dy > next.offsetHeight / 2) swap(next, true);
      else if (prev?.dataset.id && dy < -prev.offsetHeight / 2) swap(prev, false);
      row.style.transform = `translateY(${dy}px)`;
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      row.classList.remove('is-lifted');
      const at = row.style.transform;
      row.style.transform = '';
      if (at) play(row, [{ transform: at }, { transform: 'none' }], 0.35, 0);
      onDrop([...list.querySelectorAll(':scope > [data-id]')].map((r) => r.dataset.id));
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up, { once: true });
    grip.addEventListener('pointercancel', up, { once: true });
  });
}

// A button that asks once more before it does something final.
export function sureButton(text, sure, run) {
  let armed = 0;
  const b = h('button.text-btn.is-danger', {
    onclick: () => {
      if (armed) { clearTimeout(armed); return run(); }
      b.textContent = sure;
      armed = setTimeout(() => { armed = 0; b.textContent = text; }, 3500);
    },
  }, text);
  return b;
}
