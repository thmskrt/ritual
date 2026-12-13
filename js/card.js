import { TIERS } from './tiers.js';
import { setOdometer } from './odometer.js';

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
  const w = 1000, h = 630.5, r = 37, i = 2.5;
  const x0 = i, y0 = i, x1 = w - i, y1 = h - i;
  return `M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}`
    + `H${x0 + r}A${r} ${r} 0 0 1 ${x0} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
})();

export function createCard(root, { interactive = true } = {}) {
  root.classList.add('card');
  root.innerHTML = `
    <div class="card-body"></div>
    <div class="card-texture"></div>
    <div class="card-rosette"></div>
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
    <div class="card-sheen"></div>
    <div class="card-sweep"></div>
    <svg class="card-charge" viewBox="0 0 1000 630.5" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength="1" d="${EDGE}"/>
    </svg>`;

  const q = (s) => root.querySelector(s);
  const els = {
    tier: q('.card-tier'),
    chip: q('.card-chip-slot'),
    num: q('.card-num'),
    name: q('.card-name'),
    since: q('.card-since-v'),
    rosette: q('.card-rosette'),
    sinceLabel: q('.card-since small'),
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
  }

  function update({ tier = 0, name = '', since = '', streak = 0, sinceLabel = 'Mitglied seit' }) {
    setTier(tier);
    els.name.textContent = name || 'Mitglied';
    els.since.textContent = since;
    els.sinceLabel.textContent = sinceLabel;
    setOdometer(els.num, streak, 3);
    root.setAttribute(
      'aria-label',
      `Statuskarte ${TIERS[tier].name}, ${streak} Tage in Folge`,
    );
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

  if (interactive) attachTilt(root);

  root.setAttribute('role', 'img');
  charge(0);
  return { el: root, update, setTier, sweep, charge };
}

// Tilt with a specular highlight that follows the light source: by pointer,
// and on phones by how the device is held, like a card in a wallet app.
const tiltCards = new Set();
let motionOn = false;
let motionTarget = null;
let motionFrame = 0;
let base = null;

function setTilt(card, x, y) {
  card.style.setProperty('--rx', `${(0.5 - y) * 14}deg`);
  card.style.setProperty('--ry', `${(x - 0.5) * 18}deg`);
  card.style.setProperty('--mx', `${x * 100}%`);
  card.style.setProperty('--my', `${y * 100}%`);
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function onOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  // the neutral position drifts towards how the phone is being held, so the
  // card reacts to movement rather than to posture
  if (!base) base = { b: e.beta, g: e.gamma };
  base.b += (e.beta - base.b) * 0.015;
  base.g += (e.gamma - base.g) * 0.015;
  motionTarget = { x: clamp01(0.5 + (e.gamma - base.g) / 36), y: clamp01(0.5 + (e.beta - base.b) / 36) };
  if (!motionFrame) {
    motionFrame = requestAnimationFrame(() => {
      motionFrame = 0;
      for (const card of tiltCards) {
        if (!card.isConnected) { tiltCards.delete(card); continue; }
        if (card.classList.contains('is-tilting')) continue;
        card.classList.add('is-moving');
        setTilt(card, motionTarget.x, motionTarget.y);
      }
    });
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

function attachTilt(card) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let target = null;
  tiltCards.add(card);

  const apply = () => {
    frame = 0;
    if (target) setTilt(card, target.x, target.y);
  };

  card.addEventListener('pointermove', (e) => {
    if (reduce.matches) return;
    const r = card.getBoundingClientRect();
    target = {
      x: clamp01((e.clientX - r.left) / r.width),
      y: clamp01((e.clientY - r.top) / r.height),
    };
    card.classList.add('is-tilting');
    if (!frame) frame = requestAnimationFrame(apply);
  });

  const reset = () => {
    target = null;
    card.classList.remove('is-tilting');
    if (motionOn && motionTarget) return;
    setTilt(card, 0.5, 0.5);
    card.style.setProperty('--mx', '30%');
    card.style.setProperty('--my', '20%');
  };
  card.addEventListener('pointerleave', reset);
  card.addEventListener('pointercancel', reset);
  reset();
}

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
