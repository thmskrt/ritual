// ── Rank marks ────────────────────────────────────────────────────────────
// A rank is shown the way a charge card shows it: as the card itself, in
// miniature. Each tier is a small card in its own lacquer, with its chip
// metal, an engraved medallion that gains a ring per rank, and from Platin
// a fine frame (doubled from Smaragd). Colours are lighter than the big
// card's lacquer so the tiers stay apart at the size of a word.

import { TIERS } from './tiers.js';

const LOOK = [
  { body: ['#5d6066', '#26272a'], ink: '#cfd2d8', chip: ['#9a9da3', '#4b4e53'] },
  { body: ['#3d62ad', '#142144'], ink: '#d3ddf2', chip: ['#eef1f6', '#8a919c'] },
  { body: ['#25837c', '#0a2e2f'], ink: '#d0ebe7', chip: ['#eef1f6', '#8a919c'] },
  { body: ['#e7e3db', '#9a958b'], ink: '#4d4942', chip: ['#cfccc6', '#76726b'] },
  { body: ['#a82a43', '#3b0b16'], ink: '#f3d6c8', chip: ['#f7d8c8', '#ad785f'] },
  { body: ['#1f7d50', '#082f1d'], ink: '#ecdaa8', chip: ['#f6e2b0', '#a0782f'] },
  { body: ['#2b2721', '#050504'], ink: '#e3b860', chip: ['#f6e2b0', '#a0782f'] },
];

const W = 64;
const H = 40;

function markup(tier) {
  const { body, ink, chip } = LOOK[tier];
  const { rings, frame } = TIERS[tier];
  const card = `x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="4.4"`;
  let s = '';
  // the lacquer, and a soft light across its upper left
  s += `<rect ${card} fill="url(#b)"/><rect ${card} fill="url(#l)"/>`;
  // engraved frame lines
  for (let f = 0; f < frame; f++) {
    const i = 3 + f * 1.9;
    s += `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${H - 2 * i}" rx="${2.6 - f * 0.6}" fill="none" stroke="${ink}" stroke-opacity=".6" stroke-width=".55"/>`;
  }
  // the chip
  s += `<rect x="8.5" y="14" width="11" height="8.6" rx="1.7" fill="url(#c)"/>`;
  s += `<path d="M8.5 18.3h11M14 14v3M14 19.6v3" stroke="#000" stroke-opacity=".28" stroke-width=".55"/>`;
  // the medallion: a ring per rank round a struck centre
  const cx = 47;
  const cy = 20;
  s += `<circle cx="${cx}" cy="${cy}" r="3" fill="${ink}" fill-opacity=".9"/>`;
  for (let r = 0; r <= Math.min(rings, 4); r++) {
    s += `<circle cx="${cx}" cy="${cy}" r="${5.2 + r * 2.1}" fill="none" stroke="${ink}" stroke-opacity="${(0.75 - r * 0.1).toFixed(2)}" stroke-width=".6"/>`;
  }
  // a line of engraving where the name would be
  s += `<rect x="8.5" y="30" width="15" height="1.6" rx=".8" fill="${ink}" fill-opacity=".55"/>`;
  // the edge, so even the dark cards stand off a black page
  const gold = tier === TIERS.length - 1;
  s += `<rect ${card} fill="none" stroke="${gold ? ink : '#fff'}" stroke-opacity="${gold ? 0.85 : 0.22}" stroke-width=".8"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${body[0]}"/><stop offset="1" stop-color="${body[1]}"/></linearGradient>
      <linearGradient id="l" x1="0" y1="0" x2=".7" y2=".9"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${chip[0]}"/><stop offset="1" stop-color="${chip[1]}"/></linearGradient>
    </defs>${s}</svg>`;
}

const cache = new Map();
export function emblemURL(tier) {
  if (!cache.has(tier)) {
    const svg = markup(tier).replace(/\n\s*/g, '');
    cache.set(tier, `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`);
  }
  return cache.get(tier);
}

// a rank mark element, sized by CSS (.emblem)
export function emblemHTML(tier, cls = '') {
  return `<i class="emblem ${cls}" aria-hidden="true" style="background-image:${emblemURL(tier).replace(/"/g, '&quot;')}"></i>`;
}
