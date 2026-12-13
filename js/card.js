import { TIERS } from './tiers.js';
import { setOdometer } from './odometer.js';
import { Spring, schedule } from './spring.js';

// ── Guilloche ─────────────────────────────────────────────────────────────
// Each ring is a bundle of closed waves r(θ) = R + a·sin(kθ + φ) + b·sin(mθ).
// Shifting φ across the bundle weaves the lines into the lattice found on
// banknotes and engraved watch dials. Rings are earned one per tier; rings
// not yet earned sit on the card as a blind embossed circle.

const RINGS = [
  { r: 34, a: 7, k: 12, b: 0, m: 0, lines: 8 },
  { r: 58, a: 8, k: 20, b: 2, m: 5, lines: 8 },
  { r: 83, a: 8, k: 28, b: 2, m: 7, lines: 10 },
  { r: 108, a: 8, k: 36, b: 2.5, m: 6, lines: 10 },
  { r: 134, a: 9, k: 44, b: 2.5, m: 9, lines: 12 },
  { r: 162, a: 9, k: 54, b: 2, m: 8, lines: 12 },
];

function ringPaths(ring) {
  const { r, a, k, b, m, lines } = ring;
  const steps = Math.max(200, k * 9);
  const out = [];
  for (let j = 0; j < lines; j++) {
    const phase = (j / lines) * Math.PI * 2;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const rad = r + a * Math.sin(k * t + phase) + b * Math.sin(m * t);
      const x = (rad * Math.cos(t)).toFixed(1);
      const y = (rad * Math.sin(t)).toFixed(1);
      d += (i === 0 ? 'M' : 'L') + x + ' ' + y;
    }
    out.push(d + 'Z');
  }
  return out;
}

const pathCache = RINGS.map(() => null);
const getRing = (i) => (pathCache[i] ??= ringPaths(RINGS[i]));

function rosetteMarkup(earned, ink) {
  let body = '';
  for (let i = 0; i < RINGS.length; i++) {
    if (i < earned) {
      const paths = getRing(i).map((d) => `<path d="${d}"/>`).join('');
      // outer rings recede so the engraving never fights the lettering
      const opacity = (0.6 - i * 0.055).toFixed(3);
      body += `<g stroke="${ink}" stroke-opacity="${opacity}" stroke-width="0.5" fill="none">${paths}</g>`;
    } else {
      body += `<circle r="${RINGS[i].r}" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="0.8"/>`;
    }
  }
  // inner hairline around the monogram
  body += `<circle r="20" fill="none" stroke="${ink}" stroke-opacity="${earned ? 0.5 : 0.18}" stroke-width="0.6"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-200 -200 400 400">${body}</svg>`;
}

const rosetteCache = new Map();
export function rosetteURL(earned, ink) {
  const key = `${earned}|${ink}`;
  if (!rosetteCache.has(key)) {
    const blob = new Blob([rosetteMarkup(earned, ink)], { type: 'image/svg+xml' });
    rosetteCache.set(key, URL.createObjectURL(blob));
  }
  return rosetteCache.get(key);
}

// ── Surfaces ──────────────────────────────────────────────────────────────

const noise = (freq, octaves, seed) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='380'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${octaves}' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
  )}")`;

export const TEXTURES = {
  matte: noise('0.85', 3, 4),
  brushed: noise('0.0025 0.75', 2, 9),
};

// ── Chip ──────────────────────────────────────────────────────────────────

const CHIP = {
  graphite: ['#6d7076', '#3e4045', '#8a8d92'],
  silver: ['#d9dce0', '#8e9399', '#f2f3f5'],
  titanium: ['#d8d2c7', '#8a8479', '#efebe4'],
  rose: ['#e8bfab', '#9b6754', '#f7ded2'],
  gold: ['#e3c27f', '#9a7434', '#f6e2b0'],
};

function chipSVG(kind) {
  const [mid, dark, light] = CHIP[kind];
  const id = `chip-${kind}`;
  return `<svg class="card-chip" viewBox="0 0 50 38" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
    </linearGradient></defs>
    <rect x=".5" y=".5" width="49" height="37" rx="6" fill="url(#${id})" stroke="${dark}" stroke-width=".6"/>
    <g fill="none" stroke="${dark}" stroke-width=".7" stroke-opacity=".85">
      <path d="M17 .5v11.5M33 .5v11.5M17 26v11.5M33 26v11.5M.5 13h11.5M38 13h11.5M.5 25h11.5M38 25h11.5"/>
      <rect x="12" y="9.5" width="26" height="19" rx="4"/>
    </g>
  </svg>`;
}

// ── Card ──────────────────────────────────────────────────────────────────

// The card outline as one path, starting at the top-left and running
// clockwise, in a 1000 × 630.5 box (ISO card ratio) with the card's radius.
const EDGE = (() => {
  const w = 1000, h = 630.5, r = 36, i = 6;
  const x0 = i, y0 = i, x1 = w - i, y1 = h - i;
  return `M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}`
    + `H${x0 + r}A${r} ${r} 0 0 1 ${x0} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
})();

// Layers every face shares: lacquered body, surface grain, and the metal
// itself, whose reflections move with the light.
const SURFACE = `
  <div class="card-body"></div>
  <div class="card-texture"></div>
  <div class="card-metal"></div>`;
const GLOSS = `
  <div class="card-sheen"></div>
  <div class="card-edge"></div>`;

export function createCard(root, { interactive = true } = {}) {
  root.classList.add('card');
  root.innerHTML = `
    <div class="card-face card-front">
      ${SURFACE}
      <div class="card-rosette"></div>
      <div class="card-glint"></div>
      <div class="card-monogram" aria-hidden="true">R</div>
      <div class="card-frame"></div>
      <div class="card-content">
        <span class="card-brand">Ritual</span>
        <span class="card-tier"></span>
        <span class="card-chip-slot"></span>
        <div class="card-streak">
          <span class="card-num"></span>
          <span class="card-num-label">Tage<br>in Folge</span>
        </div>
        <span class="card-name"></span>
        <span class="card-since"><small>Mitglied seit</small><span class="card-since-v"></span></span>
      </div>
      ${GLOSS}
      <div class="card-sweep"></div>
      <svg class="card-charge" viewBox="0 0 1000 630.5" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength="1" d="${EDGE}"/>
      </svg>
    </div>
    ${interactive ? `
    <div class="card-face card-back" aria-hidden="true">
      ${SURFACE}
      <div class="card-stripe"></div>
      <div class="card-back-content">
        <div class="card-sign"><span class="card-sign-name"></span></div>
        <div class="card-best"><small>Bestmarke</small><b></b></div>
        <p class="card-fine">Diese Karte ist persönlich und nicht übertragbar. Ihr Rang entsteht allein aus gehaltenen Tagen und lässt sich nicht erwerben.</p>
        <span class="card-back-tier"></span>
        <span class="card-back-mark">R</span>
      </div>
      ${GLOSS}
    </div>` : ''}`;

  const q = (s) => root.querySelector(s);
  const els = {
    front: q('.card-front'),
    back: q('.card-back'),
    tier: q('.card-tier'),
    chip: q('.card-chip-slot'),
    num: q('.card-num'),
    name: q('.card-name'),
    since: q('.card-since-v'),
    rosette: q('.card-rosette'),
    glint: q('.card-glint'),
    sinceLabel: q('.card-since small'),
    signName: q('.card-sign-name'),
    best: q('.card-best b'),
    backTier: q('.card-back-tier'),
  };

  let currentTier = -1;

  function setTier(idx) {
    if (idx === currentTier) return;
    currentTier = idx;
    const t = TIERS[idx];
    root.dataset.tier = idx;
    root.dataset.finish = t.finish;
    root.dataset.frame = t.frame;
    root.style.setProperty('--ink', t.ink);
    root.style.setProperty('--base-a', t.base[0]);
    root.style.setProperty('--base-b', t.base[1]);
    els.tier.textContent = t.name;
    els.chip.innerHTML = chipSVG(t.chip);
    els.rosette.style.backgroundImage = `url("${rosetteURL(t.rings, t.ink)}")`;
    // the same engraving in white, revealed only where the light falls
    els.glint.style.backgroundImage = `url("${rosetteURL(t.rings, '#ffffff')}")`;
    if (els.backTier) els.backTier.textContent = `${t.name} · ${t.tone}`;
  }

  function update({ tier = 0, name = '', since = '', streak = 0, sinceLabel = 'Mitglied seit', best }) {
    setTier(tier);
    els.name.textContent = name || 'Mitglied';
    els.since.textContent = since;
    els.sinceLabel.textContent = sinceLabel;
    setOdometer(els.num, streak, 3);
    if (els.signName) els.signName.textContent = name || 'Mitglied';
    if (els.best) els.best.textContent = String(Math.max(best ?? streak, streak)).padStart(3, '0');
    root.setAttribute('aria-label', `Statuskarte ${TIERS[tier].name}, ${streak} Tage in Folge`);
  }

  // Today's progress, engraved around the edge of the card. 0 hides it,
  // 1 closes the loop.
  const edge = root.querySelector('.card-charge path');
  function charge(p) {
    const v = Math.max(0, Math.min(1, p));
    edge.style.strokeDashoffset = String(1 - v);
    root.classList.toggle('is-charged', v >= 1);
  }

  function sweep() {
    root.classList.remove('is-sweeping');
    void root.offsetWidth;
    root.classList.add('is-sweeping');
  }

  root.setAttribute('role', 'img');
  charge(0);
  const api = { el: root, update, setTier, sweep, charge };
  if (interactive) Object.assign(api, attachMotion(root, els));
  else light(els.front, 0, 0);
  return api;
}

// ── Light ─────────────────────────────────────────────────────────────────
// One fixed light above and to the left of the viewer. As a face turns, its
// reflection travels across it: the band of light on the metal, the bright
// spot, the glint along the edge facing the light, and the engraved lines
// that catch it.

function light(face, rx, ry) {
  if (!face) return;
  const a = (ry * Math.PI) / 180;
  const b = (rx * Math.PI) / 180;
  const lx = 0.3 + Math.sin(a) * 1.35;
  const ly = 0.2 - Math.sin(b) * 1.35;
  face.style.setProperty('--lx', lx.toFixed(4));
  face.style.setProperty('--ly', ly.toFixed(4));
  // direction from the card's centre towards the light, for the edge glint
  face.style.setProperty('--ea', `${((Math.atan2(lx - 0.5, -(ly - 0.5)) * 180) / Math.PI).toFixed(1)}deg`);
  // the light's position in the rosette's own box (69% across, 45% down,
  // 76% of the card's width square)
  const h = 1 / 1.586;
  face.style.setProperty('--gx', `${(((lx - 0.31) / 0.76) * 100).toFixed(2)}%`);
  face.style.setProperty('--gy', `${(((ly * h - (0.45 * h - 0.38)) / 0.76) * 100).toFixed(2)}%`);
}

// ── Motion ────────────────────────────────────────────────────────────────
// The card is a physical object on springs. It tilts towards the pointer or
// with the phone, can be picked up and turned with a finger, flicked so it
// spins over to its back, struck from below, and made to tremble. Every
// motion carries its velocity into the next one.

const tiltCards = new Set();
let motionOn = false;
let base = null;
let gyro = { rx: 0, ry: 0 };

function onOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  // the neutral position drifts towards how the phone is held, so the card
  // answers movement rather than posture
  if (!base) base = { b: e.beta, g: e.gamma };
  base.b += (e.beta - base.b) * 0.012;
  base.g += (e.gamma - base.g) * 0.012;
  const clamp = (v) => Math.max(-16, Math.min(16, v));
  gyro = { rx: clamp(-(e.beta - base.b) * 0.7), ry: clamp((e.gamma - base.g) * 0.7) };
  for (const c of tiltCards) {
    if (!c.isConnected) tiltCards.delete(c);
    else c._gyro?.();
  }
}

function startMotion() {
  if (motionOn || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  motionOn = true;
  window.addEventListener('deviceorientation', onOrientation);
}

// Android reports orientation freely. iOS asks first, and only in answer to a
// tap, so main.js calls this from one.
export function requestMotion() {
  if (motionOn || typeof DeviceOrientationEvent === 'undefined') return;
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission()
      .then((r) => { if (r === 'granted') startMotion(); })
      .catch(() => {});
  } else {
    startMotion();
  }
}

if (typeof DeviceOrientationEvent !== 'undefined'
  && typeof DeviceOrientationEvent.requestPermission !== 'function'
  && matchMedia('(pointer: coarse)').matches) {
  startMotion();
}

const norm = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

function attachMotion(card, els) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let landing = null;
  const draw = () => schedule(render);
  const spring = (response, bounce, precision) => new Spring(0, { response, bounce, precision, onUpdate: draw });

  const rx = spring(0.5, 0.18, 0.01);
  const ry = spring(0.55, 0.2, 0.01);
  const x = spring(0.45, 0.25, 0.05);
  const y = spring(0.5, 0.3, 0.05);
  const z = spring(0.4, 0.2, 0.0005); // lift, as a change of scale
  y.onUpdate = (v, s) => {
    // a card struck upwards reports when it comes back down through rest
    if (landing && v >= 0 && s.velocity > 0) {
      const fn = landing;
      landing = null;
      fn();
    }
    draw();
  };

  let dragging = null;
  let hover = null;
  let backTimer = 0;
  let half = null;
  let full = null;

  function render() {
    const R = ry.value;
    card.style.transform = `translate3d(${x.value.toFixed(2)}px, ${y.value.toFixed(2)}px, 0) scale(${(1 + z.value).toFixed(4)}) rotateX(${rx.value.toFixed(2)}deg) rotateY(${R.toFixed(2)}deg)`;
    card.style.setProperty('--lift', Math.max(0, z.value).toFixed(4));
    const r = norm(R);
    const frontShows = Math.abs(r) < 90;
    card.classList.toggle('shows-back', !frontShows);
    light(els.front, rx.value, r);
    light(els.back, rx.value, r > 0 ? r - 180 : r + 180);
    if (half && !frontShows) { const fn = half; half = null; fn(); }
    if (full && !half && frontShows) { const fn = full; full = null; fn(); }
  }

  // where the card wants to rest when nobody holds it
  function home() {
    if (dragging) return;
    const tx = hover ? (0.5 - hover.y) * 14 : gyro.rx;
    const ty = hover ? (hover.x - 0.5) * 18 : gyro.ry;
    rx.to(tx);
    const rest = Math.round(ry.target / 180) * 180;
    ry.to(rest + ty);
  }
  card._gyro = () => { if (!hover) home(); };
  tiltCards.add(card);
  card.classList.add('is-live');

  card.addEventListener('pointermove', (e) => {
    if (reduce.matches) return;
    const r = card.getBoundingClientRect();
    if (dragging && e.pointerId === dragging.id) {
      const dx = e.clientX - dragging.x0;
      const dy = e.clientY - dragging.y0;
      if (!dragging.moved && Math.hypot(dx, dy) > 6) {
        dragging.moved = true;
        // a quick, tight follow while held
        rx.config(0.2, 0.1); ry.config(0.2, 0.1); x.config(0.2, 0.1); y.config(0.2, 0.1);
        z.to(0.04);
      }
      if (dragging.moved) {
        const now = e.timeStamp;
        const dt = Math.max(1, now - dragging.t) / 1000;
        dragging.vx = 0.7 * dragging.vx + 0.3 * ((e.clientX - dragging.lx) / dt);
        dragging.lx = e.clientX;
        dragging.t = now;
        ry.to(dragging.ry0 + dx * 0.55);
        rx.to(Math.max(-28, Math.min(28, -dy * 0.3)));
        // the card follows the finger a little, as if on a rubber band
        x.to(dx * 0.14);
        y.to(dy * 0.1);
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      hover = {
        x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      };
      home();
    }
  });

  card.addEventListener('pointerleave', () => {
    hover = null;
    if (!dragging) home();
  });

  card.addEventListener('pointerdown', (e) => {
    if (reduce.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    clearTimeout(backTimer);
    dragging = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, t: e.timeStamp, vx: 0, ry0: ry.value, moved: false };
    try { card.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    z.config(0.3, 0.3).to(0.02);
  });

  const release = (e) => {
    if (!dragging || (e && e.pointerId !== dragging.id)) return;
    const d = dragging;
    dragging = null;
    rx.config(0.5, 0.3); x.config(0.5, 0.35); y.config(0.5, 0.35);
    // let go: the turn keeps its speed and comes to rest face up or face down
    ry.config(0.75, 0.24);
    const v = d.moved ? d.vx * 0.55 : 0;
    const projected = ry.value + v * 0.22;
    ry.to(Math.round(projected / 180) * 180, v || ry.velocity);
    x.to(0);
    y.to(0);
    z.config(0.4, 0.35).to(0);
    if (d.moved) card._dragged = performance.now();
    home();
    restBack();
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
  card.addEventListener('lostpointercapture', release);

  // a click that ended a drag is not a tap; a tap on the back turns it over
  card.addEventListener('click', (e) => {
    if (performance.now() - (card._dragged || 0) < 350) {
      e.stopImmediatePropagation();
      return;
    }
    if (Math.abs(norm(ry.target)) > 90) {
      e.stopImmediatePropagation();
      turnToFront(1);
    }
  }, true);

  function turnToFront(dir) {
    clearTimeout(backTimer);
    ry.config(0.7, 0.22);
    ry.to(Math.round(ry.target / 180) * 180 + 180 * dir, ry.velocity + 500 * dir);
  }

  // a card left on its back turns itself face up again after a while
  function restBack() {
    clearTimeout(backTimer);
    backTimer = setTimeout(() => {
      if (!dragging && Math.abs(norm(ry.target)) > 90) turnToFront(1);
    }, 9000);
  }

  render();

  return {
    // strike the card: velocities in px/s, deg/s and scale/s
    impulse({ x: vx = 0, y: vy = 0, rx: vrx = 0, ry: vry = 0, lift = 0 } = {}, { onLand } = {}) {
      if (reduce.matches) { onLand?.(); return; }
      if (onLand) landing = onLand;
      x.config(0.45, 0.25); y.config(0.5, 0.32); rx.config(0.5, 0.2); z.config(0.45, 0.25);
      x.kick(vx); y.kick(vy); rx.kick(vrx); ry.kick(vry); z.kick(lift);
    },
    // turn all the way over, once or more, with callbacks as the back comes
    // into view and as the front returns
    flip({ turns = 1, velocity = 1300, onHalf, onFull } = {}) {
      half = onHalf || null;
      full = onFull || null;
      if (reduce.matches) {
        half?.(); full?.(); half = full = null;
        return;
      }
      ry.config(0.95, 0.16);
      ry.to(Math.round(ry.target / 360) * 360 + 360 * turns, velocity);
    },
    // shaken by random blows that grow until the card gives
    tremble(ms) {
      if (reduce.matches) return;
      const t0 = performance.now();
      x.config(0.12, 0.2); y.config(0.12, 0.2); rx.config(0.15, 0.2);
      const step = () => {
        const k = (performance.now() - t0) / ms;
        if (k >= 1) {
          x.config(0.45, 0.25); y.config(0.5, 0.3); rx.config(0.5, 0.18);
          x.to(0); y.to(0); rx.to(0); z.to(0);
          return;
        }
        const amp = k * k;
        x.kick((Math.random() - 0.5) * 900 * amp);
        y.kick((Math.random() - 0.5) * 600 * amp);
        rx.kick((Math.random() - 0.5) * 220 * amp);
        z.to(0.035 * k);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };
}

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
