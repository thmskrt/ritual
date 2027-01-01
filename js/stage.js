// ── The stage ─────────────────────────────────────────────────────────────
// The upper half of a ritual's page: its product, large, and the one thing
// to do with it. Lists show one product at a time; water pours from a bottle
// into glasses.

import { Spring, MOTION, springEasing } from './spring.js';
import { habitIcon, iconSVG } from './icons.js';
import { nextItem, takenOn } from './items.js';
import { picture } from './pictures.js';
import { SHOTS, BOTTLE_SHAPE, habitShot, itemShot, shotURL, waterState } from './products.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg>';
const PICTURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.6"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.6-4.2 3.1 2.6 3.4-3.6 4.4 4.4"/></svg>';

const el = (cls, tag = 'div') => {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
};
const image = (src, cls = '') => {
  const i = el(cls, 'img');
  i.src = src;
  i.alt = '';
  i.draggable = false;
  return i;
};

// One product: the person's picture, a built-in shot, or the symbol. Blank
// packages carry the name on their label.
function product({ id, name, shot, icon, small = false }) {
  const own = picture(id);
  if (own) return image(own.url, own.isCut ? 'pd-own is-cut' : 'pd-own');
  if (shot && SHOTS[shot]) {
    const s = SHOTS[shot];
    const box = el('pd-shot');
    box.style.setProperty('--ar', s.w / s.h);
    box.append(image(shotURL(shot)));
    if (s.label && !small) {
      const label = el('pd-label', 'span');
      const [top, height, width] = s.label;
      label.style.cssText = `top:${top}%;height:${height}%;width:${width}%`;
      label.textContent = name;
      box.append(label);
    }
    return box;
  }
  const sym = el('pd-symbol');
  sym.innerHTML = iconSVG(icon);
  return sym;
}

const itemProduct = (it, small) => product({ id: it.id, name: it.name, shot: itemShot(it.name), small });

// the small picture in the list of the day; a list shows what comes next
export function thumb(h, today) {
  if (h.items) {
    const it = nextItem(h, today) ?? h.items[h.items.length - 1];
    return { key: `${it.id}|${it.name}|${picture(it.id)?.url ?? ''}`, node: () => itemProduct(it, true) };
  }
  const shot = habitShot(h);
  const own = picture(h.id);
  if (!own && !shot) return null;
  return {
    key: `${h.id}|${shot}|${own?.url ?? ''}`,
    node: () => (!own && shot === 'water' ? image(shotURL('bottle-full'), 'pd-own is-cut') : product({ id: h.id, name: h.name, shot, small: true })),
  };
}

function play(node, frames, response = MOTION.smooth.response, bounce = 0, opts = {}) {
  if (reduceMotion.matches) return null;
  const { easing, duration } = springEasing(response, bounce);
  return node.animate(frames, { duration: duration * 1000, easing, fill: 'backwards', ...opts });
}

// ── Water ─────────────────────────────────────────────────────────────────

function createWater(h, own) {
  const root = el('pd-water');
  const bottle = el('pd-bottle');
  let level = null;
  if (own) {
    bottle.append(product({ id: h.id, name: h.name }));
  } else {
    const full = image(shotURL('bottle-full'), 'pd-full');
    const surface = el('pd-surface', 'i');
    bottle.append(image(shotURL('bottle-empty')), full, surface);
    const { top, bottom, widths } = BOTTLE_SHAPE;
    level = new Spring(1, {
      ...MOTION.slow,
      precision: 0.0005,
      onUpdate: (raw) => {
        const v = Math.max(0, Math.min(1, raw));
        const y = bottom - (bottom - top) * v;
        full.style.clipPath = `inset(${y.toFixed(2)}% 0 0 0)`;
        // as wide as the bottle is at this height
        const f = (1 - v) * (widths.length - 1);
        const i = Math.min(widths.length - 2, Math.floor(f));
        surface.style.top = `${y.toFixed(2)}%`;
        surface.style.width = `${(widths[i] + (widths[i + 1] - widths[i]) * (f - i)).toFixed(1)}%`;
        surface.style.opacity = v < 0.015 || v > 0.995 ? '0' : '1';
      },
    });
  }
  const shelf = el('pd-glasses');
  const count = el('pd-count', 'span');
  const left = el('pd-left');
  left.append(bottle, count);
  root.append(left, shelf);

  let now = null;
  let swap = 0;

  function glass(pour) {
    const g = el('pd-glass');
    const full = image(shotURL('glass-full'), 'pd-full');
    g.append(image(shotURL('glass-empty')), full);
    if (pour) {
      play(g, [{ opacity: 0, translate: '0 -18px' }, { opacity: 1, translate: '0 0' }], MOTION.soft.response, MOTION.soft.bounce);
      play(full, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], MOTION.slow.response, 0, { delay: 140 });
    }
    return g;
  }

  return {
    root,
    update(amount) {
      const st = waterState(h, amount);
      const first = !now;
      // glasses keep one size for the whole day, chosen by the target
      const planned = Math.max(st.glasses, Math.ceil(h.goal.target / h.goal.step - 1e-6));
      const show = Math.min(12, st.glasses);
      const cols = planned <= 4 ? 2 : planned <= 9 ? 3 : 4;
      shelf.style.setProperty('--cols', cols);
      shelf.style.setProperty('--rows', Math.ceil(Math.min(12, planned) / cols));
      while (shelf.children.length > show) shelf.lastChild.remove();
      for (let i = shelf.children.length; i < show; i++) shelf.append(glass(!first));
      shelf.dataset.more = st.glasses > 12 ? `+${st.glasses - 12}` : '';

      count.textContent = own ? '' : st.bottles > 1 ? `Flasche ${st.bottle} von ${st.bottles}` : '';
      if (level) {
        clearTimeout(swap);
        if (first) level.set(st.level);
        else if (st.bottle > now.bottle) {
          // the last of the old bottle runs out, then a new one is set down
          level.to(0);
          swap = setTimeout(() => {
            level.set(1);
            play(bottle, [{ opacity: 0, translate: '-26px 0' }, { opacity: 1, translate: '0 0' }], MOTION.smooth.response);
            level.to(st.level);
          }, reduceMotion.matches ? 0 : 620);
        } else level.to(st.level);
      }
      now = st;
    },
  };
}

// ── The stage itself ──────────────────────────────────────────────────────
// on.take(itemId, taken) · on.toggle() · on.picture({ id, name })

export function createStage(h, getToday, on) {
  const root = el('pd');
  const scene = el('pd-scene');
  const slot = el('pd-slot');
  const pic = el('pd-pic', 'button');
  pic.type = 'button';
  const foot = el('pd-foot');
  const rail = el('pd-rail');
  const name = el('pd-name', 'p');
  const act = el('btn pd-act', 'button');
  act.type = 'button';
  scene.append(slot, pic);
  root.append(scene, foot);

  const isList = Boolean(h.items);
  const shot = isList ? null : habitShot(h);
  let water = null;
  let view = null; // the list entry on show, null for the whole shelf
  let held = 0;

  if (isList) foot.append(name, rail, act);
  else if (!h.goal) foot.append(act);

  const target = () => {
    if (!isList) return { id: h.id, name: h.name };
    const it = h.items.find((x) => x.id === view);
    return it ? { id: it.id, name: it.name } : null;
  };

  function fill(into) {
    into.replaceChildren();
    into.classList.toggle('is-shelf', isList && !view);
    water = null;
    if (isList && !view) {
      const n = h.items.length;
      const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5;
      into.style.setProperty('--n', cols);
      into.style.setProperty('--rows', Math.ceil(n / cols));
      h.items.forEach((it) => into.append(itemProduct(it, true)));
    } else if (isList) {
      into.append(itemProduct(h.items.find((x) => x.id === view)));
    } else if (shot === 'water') {
      water = createWater(h, picture(h.id));
      into.append(water.root);
      water.update(h.amount?.[getToday()] ?? 0);
    } else {
      into.append(product({ id: h.id, name: h.name, shot, icon: habitIcon(h) }));
    }
  }

  function paint() {
    const day = getToday();
    const done = h.log[day] === true;
    root.classList.toggle('is-done', done);
    const t = target();
    pic.hidden = !t;
    if (!t) scene.classList.remove('wants-picture');
    if (t) {
      // a blank package or a mere symbol asks for its picture
      const has = picture(t.id) || ['water', 'dumbbells', 'miswak'].includes(shot);
      scene.classList.toggle('wants-picture', !has);
      pic.innerHTML = `${PICTURE}<span>${has ? 'Bild' : 'Bild suchen'}</span>`;
      pic.classList.toggle('is-quiet', Boolean(has));
      pic.setAttribute('aria-label', `${t.name}: ${has ? 'Bild ändern' : 'Bild suchen'}`);
    }
    if (isList) {
      const got = new Set(takenOn(h, day));
      const at = h.items.findIndex((x) => x.id === view);
      name.replaceChildren();
      const b = el('', 'b');
      b.textContent = view ? h.items[at].name : 'Alles genommen';
      const s = el('', 'span');
      s.textContent = view ? `${at + 1} von ${h.items.length}` : `${h.items.length} von ${h.items.length}`;
      name.append(b, s);
      rail.replaceChildren(...h.items.map((it) => {
        const r = el('pd-mini', 'button');
        r.type = 'button';
        r.append(itemProduct(it, true));
        r.insertAdjacentHTML('beforeend', `<i>${CHECK}</i>`);
        r.classList.toggle('is-on', it.id === view);
        r.classList.toggle('is-taken', got.has(it.id));
        r.setAttribute('aria-label', `${it.name}${got.has(it.id) ? ', genommen' : ''}`);
        r.addEventListener('click', () => show(it.id));
        return r;
      }));
      const cur = rail.children[at];
      if (cur) rail.scrollTo({ left: cur.offsetLeft - rail.clientWidth / 2 + cur.offsetWidth / 2, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      const taken = got.has(view);
      act.hidden = !view;
      act.textContent = taken ? 'Zurücknehmen' : 'Genommen';
      act.classList.toggle('is-undo', taken);
    } else {
      act.textContent = done ? 'Zurücknehmen' : 'Erledigt';
      act.classList.toggle('is-undo', done);
    }
  }

  // the seal that lands on a product once it has been taken
  function stamp(into) {
    const s = el('pd-stamp');
    s.innerHTML = CHECK;
    into.append(s);
    play(s, [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1 }], MOTION.quick.response, 0.18);
    return s;
  }

  // Bring another entry on stage. The one leaving keeps its seal for a
  // moment, then slides away; the next comes in from the other side.
  function show(id, sealed = false) {
    if (id === view) return;
    const order = (x) => (x ? h.items.findIndex((i) => i.id === x) : h.items.length);
    const dir = order(id) >= order(view) ? 1 : -1;
    scene.querySelectorAll('.pd-ghost').forEach((g) => g.remove());
    if (!reduceMotion.matches) {
      const ghost = el('pd-slot pd-ghost');
      ghost.classList.toggle('is-shelf', slot.classList.contains('is-shelf'));
      ghost.style.cssText = slot.style.cssText;
      ghost.append(...slot.childNodes);
      scene.append(ghost);
      if (sealed) stamp(ghost);
      const delay = sealed ? 420 : 0;
      play(ghost, [{ opacity: 1, translate: '0 0', scale: 1 }, { opacity: 0, translate: `${-46 * dir}% 0`, scale: 0.82 }], MOTION.smooth.response, 0, { delay, fill: 'both' })
        .onfinish = () => ghost.remove();
      view = id;
      fill(slot);
      play(slot, [{ opacity: 0, translate: `${46 * dir}% 0`, scale: 0.82 }, { opacity: 1, translate: '0 0', scale: 1 }], MOTION.smooth.response, 0, { delay: delay + 60 });
    } else {
      view = id;
      fill(slot);
    }
    paint();
  }

  pic.addEventListener('click', () => { const t = target(); if (t) on.picture(t); });
  act.addEventListener('click', () => {
    // a second tap right behind the first would take the next one unseen
    if (performance.now() < held) return;
    const day = getToday();
    if (!isList) {
      const was = h.log[day] === true;
      on.toggle();
      scene.querySelectorAll('.pd-stamp').forEach((s) => s.remove());
      if (!was && h.log[day] === true) {
        const s = stamp(scene);
        setTimeout(() => play(s, [{ opacity: 1 }, { opacity: 0 }], MOTION.smooth.response, 0, { fill: 'forwards' }) ?? s.remove(), 900);
        setTimeout(() => s.remove(), 1900);
      }
      paint();
      return;
    }
    const taken = takenOn(h, day).includes(view);
    on.take(view, !taken);
    if (takenOn(h, day).includes(view) === taken) return;
    if (taken) return paint();
    held = performance.now() + 560;
    show(nextItem(h, day)?.id ?? null, true);
  });

  if (isList) view = nextItem(h, getToday())?.id ?? null;
  fill(slot);
  paint();

  return {
    root,
    // the amount moved by the buttons below the stage
    amount(added) {
      water?.update(h.amount?.[getToday()] ?? 0);
      if (!water && added > 0) play(slot, [{ scale: 1.05, translate: '0 -8px' }, { scale: 1, translate: '0 0' }], MOTION.soft.response, MOTION.soft.bounce);
      paint();
    },
    // a picture was added, changed or removed
    refresh() {
      fill(slot);
      paint();
    },
  };
}
