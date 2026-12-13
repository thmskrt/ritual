import { TIERS } from './tiers.js';
import { setOdometer } from './odometer.js';
import { Spring, schedule, MOTION } from './spring.js';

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

// ── The room ──────────────────────────────────────────────────────────────
// What a polished card reflects: the room in front of it. A ceiling with a
// strip light, a back wall with a window and a door, side walls running away
// in perspective, a glossy floor that mirrors the window. Drawn with hard
// edges, because a mirror's sharpness is what makes it a mirror; only the
// light sources bloom.
const ROOM = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 760'>
<defs>
<linearGradient id='w' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8d8e92'/><stop offset='1' stop-color='#bdbec1'/></linearGradient>
<linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#1d1d20'/><stop offset='1' stop-color='#4b4b4f'/></linearGradient>
<linearGradient id='l' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#55565a'/><stop offset='1' stop-color='#9fa0a4'/></linearGradient>
<linearGradient id='r' x1='1' y1='0' x2='0' y2='0'><stop offset='0' stop-color='#3e3f43'/><stop offset='1' stop-color='#7c7d81'/></linearGradient>
<linearGradient id='f' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#3b3b3f'/><stop offset='1' stop-color='#0d0d0f'/></linearGradient>
<linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='.55' stop-color='#eef2f5'/><stop offset='1' stop-color='#cfd6db'/></linearGradient>
<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffffff' stop-opacity='.55'/><stop offset='1' stop-color='#ffffff' stop-opacity='0'/></linearGradient>
<filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='18'/></filter>
<filter id='a'><feGaussianBlur stdDeviation='.6'/></filter>
<filter id='t'><feGaussianBlur stdDeviation='3'/></filter>
</defs>
<g filter='url(#a)'>
<rect width='1200' height='760' fill='url(#w)'/>
<path d='M0 0H1200V150L1000 205H200L0 150Z' fill='url(#c)'/>
<path d='M0 150L200 205V525L0 610Z' fill='url(#l)'/>
<path d='M1200 150L1000 205V525L1200 610Z' fill='url(#r)'/>
<path d='M0 610L200 525H1000L1200 610V760H0Z' fill='url(#f)'/>
<path d='M200 205H1000M200 525H1000M200 205V525M1000 205V525M0 150L200 205M1200 150L1000 205M0 610L200 525M1200 610L1000 525' stroke='#2c2c30' stroke-width='3' fill='none'/>
<rect x='300' y='250' width='380' height='230' fill='#fff' opacity='.75' filter='url(#b)'/>
<rect x='300' y='250' width='380' height='230' fill='url(#s)'/>
<g filter='url(#t)'><path d='M300 430C318 404 334 412 346 396S372 380 392 402S420 392 440 408S470 380 500 398S540 386 560 404S600 390 626 406S660 396 680 410V480H300Z' fill='#7e8a86' opacity='.5'/>
<path d='M300 452C340 444 380 450 430 442S540 450 600 444S660 448 680 446V480H300Z' fill='#6d7672' opacity='.45'/></g>
<rect x='294' y='244' width='392' height='242' fill='none' stroke='#3a3a3e' stroke-width='4'/>
<path d='M490 250V480M300 345H680' stroke='#e3e5e7' stroke-width='5'/>
<path d='M490 250V480M300 345H680' stroke='#9c9ea2' stroke-width='1' transform='translate(2 2)'/>
<rect x='300' y='250' width='380' height='230' fill='none' stroke='#e6e8ea' stroke-width='7'/>
<rect x='780' y='300' width='130' height='225' fill='#56575b'/>
<path d='M780 525V300H910V525' fill='none' stroke='#d4d5d8' stroke-width='5'/>
<rect x='420' y='52' width='360' height='16' rx='8' fill='#fff' filter='url(#b)'/>
<rect x='420' y='52' width='360' height='16' rx='8' fill='#fff'/>
<rect x='300' y='540' width='380' height='160' fill='url(#g)'/>
<path d='M490 540V700M300 600H680' stroke='#ffffff' stroke-width='4' opacity='.18'/>
<rect x='780' y='532' width='130' height='120' fill='#000' opacity='.25'/>
</g>
</svg>`;

export const ROOM_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(ROOM.replace(/\n/g, ''))}")`;
if (typeof document !== 'undefined') document.documentElement.style.setProperty('--room', ROOM_URL);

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

// The card is metal under glass. Below: lacquered body, surface grain and
// the metal, whose reflections move with the light. Above: a clear glass
// coat with its own, faster reflection, so the two layers part as the card
// tilts and the surface reads as deep.
const SURFACE = `
  <div class="card-body"></div>
  <div class="card-texture"></div>
  <div class="card-metal"></div>
  <div class="card-tint"></div>`;
const GLOSS = `
  <div class="card-sheen"></div>
  <div class="card-glass"></div>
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
    </div>`;

  const q = (s) => root.querySelector(s);
  const els = {
    front: q('.card-front'),
    tier: q('.card-tier'),
    chip: q('.card-chip-slot'),
    num: q('.card-num'),
    name: q('.card-name'),
    since: q('.card-since-v'),
    rosette: q('.card-rosette'),
    glint: q('.card-glint'),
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
    // the same engraving in white, revealed only where the light falls
    els.glint.style.backgroundImage = `url("${rosetteURL(t.rings, '#ffffff')}")`;
  }

  function update({ tier = 0, name = '', since = '', streak = 0, sinceLabel = 'Mitglied seit' }) {
    setTier(tier);
    els.name.textContent = name || 'Mitglied';
    els.since.textContent = since;
    els.sinceLabel.textContent = sinceLabel;
    setOdometer(els.num, streak, 3);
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
// One fixed light above and to the left of the viewer. As the card turns,
// its reflections travel across it: the broad band on the metal, the glare
// on the glass (which travels further, being nearer), the bright spot, the
// glint along the edge facing the light, and the engraving that catches it.

function light(face, rx, ry) {
  if (!face) return;
  // the reflections are exaggerated against the small tilt: at the full 15°
  // the light has crossed most of the card
  const a = ry / MAX_TILT;
  const b = rx / MAX_TILT;
  const lx = 0.3 + a * 0.75;
  const ly = 0.2 - b * 0.75;
  // repainting the light is the costly part; skip changes too small to see
  const prev = face._light;
  if (prev && Math.abs(prev[0] - lx) < 0.002 && Math.abs(prev[1] - ly) < 0.002) return;
  face._light = [lx, ly];
  face.style.setProperty('--lx', lx.toFixed(3));
  face.style.setProperty('--ly', ly.toFixed(3));
  // the glass reflection moves π/2 times as far as the metal beneath it
  face.style.setProperty('--gl', (0.34 + (a - b * 0.6) * 0.75 * (Math.PI / 2)).toFixed(3));
  // how far the card is turned, 0–1 at full tilt, for the brightness of the rim
  face.style.setProperty('--turn', Math.min(1, Math.hypot(a, b)).toFixed(2));
  // direction from the card's centre towards the light, for the edge glint
  face.style.setProperty('--ea', `${((Math.atan2(lx - 0.5, -(ly - 0.5)) * 180) / Math.PI).toFixed(1)}deg`);
  // the light's position in the rosette's own box (69% across, 45% down,
  // 76% of the card's width square)
  const h = 1 / 1.586;
  face.style.setProperty('--gx', `${(((lx - 0.31) / 0.76) * 100).toFixed(2)}%`);
  face.style.setProperty('--gy', `${(((ly * h - (0.45 * h - 0.38)) / 0.76) * 100).toFixed(2)}%`);
}

// ── Motion ────────────────────────────────────────────────────────────────
// The card is a physical object on springs. It never turns further than
// 15°: towards that it resists like a rubber band, so the finger can lean on
// it without it ever turning away. It follows the pointer or the phone and
// can be held and tilted; left alone, it lies still and costs nothing.

export const MAX_TILT = 15;
const PI = Math.PI;

// soft limit: linear near rest, approaching ±15° asymptotically
const band = (v) => MAX_TILT * Math.tanh(v / MAX_TILT);

const tiltCards = new Set();
let motionOn = false;
let base = null;
let gyro = null;

function onOrientation(e) {
  if (e.beta == null || e.gamma == null) return;
  // the neutral position drifts towards how the phone is held, so the card
  // answers movement rather than posture
  if (!base) base = { b: e.beta, g: e.gamma };
  base.b += (e.beta - base.b) * 0.012;
  base.g += (e.gamma - base.g) * 0.012;
  gyro = { rx: band(-(e.beta - base.b) * 0.5), ry: band((e.gamma - base.g) * 0.5) };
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

function attachMotion(card, els) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let landing = null;
  const draw = () => schedule(render);
  const spring = ({ response, bounce }, precision) => new Spring(0, { response, bounce, precision, onUpdate: draw });

  const rx = spring(MOTION.settle, 0.01);
  const ry = spring(MOTION.settle, 0.01);
  const x = spring(MOTION.settle, 0.05);
  const y = spring(MOTION.settle, 0.05);
  const z = spring(MOTION.slow, 0.0005); // lift, as a change of scale
  y.onUpdate = (v, s) => {
    // a card lifted reports when it comes back down through rest
    if (landing && v >= 0 && s.velocity > 0) {
      const fn = landing;
      landing = null;
      fn();
    }
    draw();
  };
  const all = [rx, ry, x, y];
  const use = (m, ...springs) => springs.forEach((s) => s.config(m.response, m.bounce));

  let dragging = null;
  let hover = null;
  let glance = null;
  function peak() {
    if (!glance) return;
    const fn = glance.fn;
    clearTimeout(glance.timer);
    glance = null;
    fn();
  }

  function render() {
    const RX = band(rx.value);
    const RY = band(ry.value);
    card.style.transform = `translate3d(${x.value.toFixed(2)}px, ${y.value.toFixed(2)}px, 0) scale(${(1 + z.value).toFixed(4)}) rotateX(${RX.toFixed(2)}deg) rotateY(${RY.toFixed(2)}deg)`;
    card.style.setProperty('--lift', Math.max(0, z.value).toFixed(4));
    light(els.front, RX, RY);
    if (glance && Math.abs(ry.value) >= Math.abs(glance.at)) peak();
  }

  // where the card wants to rest when nobody holds it
  function home() {
    if (dragging || glance) return;
    let t;
    if (hover) t = { rx: (0.5 - hover.y) * 2 * MAX_TILT * 0.7, ry: (hover.x - 0.5) * 2 * MAX_TILT * 0.8 };
    else if (gyro) t = gyro;
    else t = { rx: 0, ry: 0 };
    rx.to(t.rx);
    ry.to(t.ry);
  }
  card._gyro = () => { if (!hover && !dragging) home(); };

  // a mirror carried past the room shows the room moving: as the page
  // scrolls, the reflection slides with it (only repainted on real change)
  let lastScroll = -1;
  const applyScroll = () => {
    if (!card.isConnected) { window.removeEventListener('scroll', onScroll); return; }
    const r = card.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const v = Math.round(r.top);
    if (Math.abs(v - lastScroll) < 2) return;
    lastScroll = v;
    els.front.style.setProperty('--scroll', String(v));
  };
  const onScroll = () => schedule(applyScroll);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  tiltCards.add(card);
  card.classList.add('is-live');

  card.addEventListener('pointermove', (e) => {
    if (reduce.matches) return;
    if (dragging && e.pointerId === dragging.id) {
      const dx = e.clientX - dragging.x0;
      const dy = e.clientY - dragging.y0;
      if (!dragging.moved && Math.hypot(dx, dy) > 4) {
        dragging.moved = true;
        // held: the card tracks the finger closely
        use(MOTION.quick, ...all);
        z.to(0.03);
      }
      if (dragging.moved) {
        const w = card.offsetWidth || 340;
        // a drag across the card's full width leans it all the way to 35°
        ry.to(dragging.ry0 + (dx / w) * 2.2 * MAX_TILT);
        rx.to(dragging.rx0 - (dy / w) * 2.2 * MAX_TILT);
        x.to(band(dx * 0.12));
        y.to(band(dy * 0.08));
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      const r = card.getBoundingClientRect();
      hover = {
        x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      };
      use(MOTION.soft, rx, ry);
      home();
    }
  });

  card.addEventListener('pointerleave', () => {
    hover = null;
    if (!dragging) { use(MOTION.settle, rx, ry); home(); }
  });

  card.addEventListener('pointerdown', (e) => {
    if (reduce.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragging = { id: e.pointerId, x0: e.clientX, y0: e.clientY, rx0: rx.value, ry0: ry.value, moved: false };
    try { card.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    z.config(MOTION.quick.response, 0).to(0.015);
  });

  const release = (e) => {
    if (!dragging || (e && e.pointerId !== dragging.id)) return;
    const d = dragging;
    dragging = null;
    // let go: it swings back with the speed it was released at and settles
    use(MOTION.settle, ...all);
    x.to(0);
    y.to(0);
    z.config(MOTION.slow.response, 0).to(0);
    if (d.moved) card._dragged = performance.now();
    home();
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);
  card.addEventListener('lostpointercapture', release);

  // a click that ended a drag is not a tap
  card.addEventListener('click', (e) => {
    if (performance.now() - (card._dragged || 0) < 350) e.stopImmediatePropagation();
  }, true);

  render();
  home();

  return {
    // set the card moving: velocities in px/s, deg/s and scale/s. It moves
    // on slow, barely bouncing springs and settles by itself.
    impulse({ x: vx = 0, y: vy = 0, rx: vrx = 0, ry: vry = 0, lift = 0 } = {}, { onLand } = {}) {
      if (reduce.matches) { onLand?.(); return; }
      if (onLand) landing = onLand;
      use(MOTION.settle, ...all);
      z.config(MOTION.settle.response, MOTION.settle.bounce);
      x.kick(vx); y.kick(vy); rx.kick(vrx); ry.kick(vry); z.kick(lift);
    },
    // turn towards the light to show the card's face in full, then return;
    // onPeak runs as it reaches the angle
    glance({ angle = 30, lift = 0.04, onPeak } = {}) {
      if (reduce.matches) { onPeak?.(); return; }
      use(MOTION.slow, rx, ry);
      z.config(MOTION.slow.response, 0).to(lift);
      ry.to(angle);
      rx.to(-angle / PI);
      glance = {
        at: angle * 0.9,
        // in case the card is held and never gets there
        timer: setTimeout(() => peak(), Math.round(Math.PI * 600)),
        fn: () => {
          onPeak?.();
          use(MOTION.settle, rx, ry);
          z.config(MOTION.settle.response, MOTION.settle.bounce).to(0);
                home();
        },
      };
    },
  };
}

export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
