// ── Rank emblems ──────────────────────────────────────────────────────────
// Every tier has a badge, the way ranks look in a game: a cut gem in the
// tier's colour, set in metal that grows with the rank. Graphit is the bare
// stone; Saphir gets a setting, Turmalin wings, Platin a second frame and
// broader wings, Rubin a ribbon, Smaragd a crown of spikes, and Onyx, black
// in gold, the full crown. Drawn once per tier and cached as an image.

const PI = Math.PI;

// the stone's colour and the metal it is set in
const LOOK = [
  { gem: '#8d9199', metal: ['#d9dce1', '#6f737a'] },
  { gem: '#3d6fd6', metal: ['#eef1f6', '#8a919c'] },
  { gem: '#1fa39a', metal: ['#eef1f6', '#8a919c'] },
  { gem: '#d8d4cc', metal: ['#f5f2ec', '#9a958b'] },
  { gem: '#d23a55', metal: ['#f7dccf', '#a56b56'] },
  { gem: '#1fae6a', metal: ['#f6e2b0', '#a0782f'] },
  { gem: '#26221c', metal: ['#f8e3a6', '#a4762a'] },
];

function hex(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// mix towards white (t > 0) or black (t < 0)
function shade(h, t) {
  const to = t > 0 ? 255 : 0;
  const k = Math.abs(t);
  return `rgb(${hex(h).map((c) => Math.round(c + (to - c) * k)).join(',')})`;
}

// a hexagon of radius r, pointing up
const hexPoints = (r) => Array.from({ length: 6 }, (_, i) => {
  const a = -PI / 2 + (i * PI) / 3;
  return [r * Math.cos(a), r * Math.sin(a)];
});
const pts = (list) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

function gem(color) {
  const outer = hexPoints(24);
  const inner = hexPoints(11.5);
  // facets catch the light from the top left: bright there, dark opposite
  const light = [0.42, 0.18, -0.25, -0.45, -0.2, 0.28];
  let s = '';
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    s += `<polygon points="${pts([outer[i], outer[j], inner[j], inner[i]])}" fill="${shade(color, light[i])}"/>`;
  }
  s += `<polygon points="${pts(inner)}" fill="${shade(color, 0.1)}"/>`;
  // the table's glint
  s += `<polygon points="${pts([inner[5], inner[0], [0, -3]])}" fill="#fff" fill-opacity=".55"/>`;
  s += `<polygon points="${pts(outer)}" fill="none" stroke="${shade(color, -0.6)}" stroke-width="1.4" stroke-linejoin="round"/>`;
  return s;
}

// one side's wing blades, drawn on the right and mirrored
const BLADES = [
  'M30 -16 L50 -27 L44 -10 L31 -5 Z',
  'M31 -1 L50 -4 L42 8 L30 9 Z',
  'M28 13 L45 19 L35 26 L24 21 Z',
];

function emblemMarkup(tier) {
  const { gem: color, metal } = LOOK[tier];
  const [hi, lo] = metal;
  const M = 'url(#m)';
  const edge = shade(lo, -0.45);
  let back = '';
  let front = '';

  const blades = tier >= 4 ? 3 : tier >= 3 ? 2 : tier >= 2 ? 1 : 0;
  if (blades) {
    const wing = BLADES.slice(0, blades).map((d) => `<path d="${d}"/>`).join('');
    back += `<g fill="${M}" stroke="${edge}" stroke-width="1.1" stroke-linejoin="round">${wing}<g transform="scale(-1 1)">${wing}</g></g>`;
  }
  if (tier >= 4) {
    // a ribbon under the setting
    back += `<path d="M-15 30 L0 40 L15 30 L15 37 L0 47 L-15 37 Z" fill="${M}" stroke="${edge}" stroke-width="1.1" stroke-linejoin="round"/>`;
  }
  if (tier === 5) {
    back += `<g fill="${M}" stroke="${edge}" stroke-width="1.1" stroke-linejoin="round">
      <path d="M-14 -28 L-9 -43 L-4 -31 Z"/><path d="M-4.5 -31 L0 -47 L4.5 -31 Z"/><path d="M4 -31 L9 -43 L14 -28 Z"/></g>`;
  }
  if (tier >= 6) {
    back += `<g fill="${M}" stroke="${edge}" stroke-width="1.1" stroke-linejoin="round">
      <path d="M-20 -30 L-22 -46 L-12 -38 L-6 -49 L0 -40 L6 -49 L12 -38 L22 -46 L20 -30 Z"/></g>
      <g fill="${hi}"><circle cx="-22" cy="-47" r="2.4"/><circle cx="-6" cy="-50" r="2.4"/><circle cx="6" cy="-50" r="2.4"/><circle cx="22" cy="-47" r="2.4"/><circle cx="0" cy="-42" r="2"/></g>`;
  }
  if (tier >= 1) {
    // the setting: a hexagon of metal round the stone, doubled from Platin
    back += `<polygon points="${pts(hexPoints(31))}" fill="${M}" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round"/>`;
    if (tier >= 3) back += `<polygon points="${pts(hexPoints(27.5))}" fill="none" stroke="${edge}" stroke-opacity=".7" stroke-width=".9"/>`;
  }
  if (tier >= 6) {
    front += `<path d="M37 -33 L39 -27 L45 -25 L39 -23 L37 -17 L35 -23 L29 -25 L35 -27 Z" fill="#fff" fill-opacity=".9"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-52 -54 104 104">
    <defs><linearGradient id="m" x1="0" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${shade(lo, 0.25)}"/><stop offset="1" stop-color="${lo}"/>
    </linearGradient></defs>
    ${back}${gem(color)}${front}</svg>`;
}

const cache = new Map();
export function emblemURL(tier) {
  if (!cache.has(tier)) {
    const svg = emblemMarkup(tier).replace(/\n\s*/g, '');
    cache.set(tier, `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`);
  }
  return cache.get(tier);
}

// a badge element, sized by CSS (.emblem)
export function emblemHTML(tier, cls = '') {
  return `<i class="emblem ${cls}" aria-hidden="true" style="background-image:${emblemURL(tier).replace(/"/g, '&quot;')}"></i>`;
}
