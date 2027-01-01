// ── From a guess to a clean edge ──────────────────────────────────────────
// Turns a picture and the network's coarse map (0…1 per pixel, how likely it
// belongs to the object) into an alpha channel. Pure arithmetic on arrays,
// used by the worker in cutout-worker.js.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Shop pictures stand on one even colour. Returns it, or null.
export function evenBackground(px, w, h) {
  const ch = [[], [], []];
  const at = [];
  const step = Math.max(1, Math.floor((w + h) / 400));
  const push = (x, y) => { const i = (y * w + x) * 4; at.push(i); for (let c = 0; c < 3; c++) ch[c].push(px[i + c]); };
  for (let x = 0; x < w; x += step) { push(x, 1); push(x, h - 2); }
  for (let y = 0; y < h; y += step) { push(1, y); push(w - 2, y); }
  const bg = ch.map((a) => a.sort((p, q) => p - q)[a.length >> 1]);
  const near = at.filter((i) => Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) < 10).length;
  return near / at.length > 0.72 ? bg : null;
}

function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let s = 0;
    const o = y * w;
    for (let x = -r; x <= r; x++) s += src[o + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = s / (2 * r + 1);
      s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / (2 * r + 1);
      s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

// Guided filter: the coarse map takes on the edges of the picture itself.
function guided(guide, p, w, h, r, eps) {
  const mul = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; };
  const mi = boxBlur(guide, w, h, r);
  const mp = boxBlur(p, w, h, r);
  const cip = boxBlur(mul(guide, p), w, h, r);
  const cii = boxBlur(mul(guide, guide), w, h, r);
  const a = new Float32Array(p.length);
  const b = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) {
    a[i] = (cip[i] - mi[i] * mp[i]) / (cii[i] - mi[i] * mi[i] + eps);
    b[i] = mp[i] - a[i] * mi[i];
  }
  const ma = boxBlur(a, w, h, r);
  const mb = boxBlur(b, w, h, r);
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = clamp(ma[i] * guide[i] + mb[i]);
  return out;
}

// keep the largest connected piece and everything near its size
function dropCrumbs(a, w, h) {
  const label = new Int32Array(a.length);
  const sizes = [0];
  const stack = [];
  for (let s = 0; s < a.length; s++) {
    if (a[s] < 0.3 || label[s]) continue;
    const id = sizes.length;
    let n = 0;
    stack.push(s);
    label[s] = id;
    while (stack.length) {
      const i = stack.pop();
      n++;
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < a.length && a[j] >= 0.3 && !label[j]) { label[j] = id; stack.push(j); }
      }
    }
    sizes.push(n);
  }
  const big = Math.max(...sizes);
  for (let i = 0; i < a.length; i++) if (label[i] ? sizes[label[i]] < big * 0.06 : a[i] > 0 && !nearKept(i)) a[i] = 0;
  function nearKept(i) {
    for (const j of [i - 1, i + 1, i - w, i + w, i - 2, i + 2, i - 2 * w, i + 2 * w]) if (label[j] && sizes[label[j]] >= big * 0.06) return true;
    return false;
  }
}

// On an even background: start at the rim and walk inwards over everything
// that looks like it, but never into what the network is sure about. That
// keeps a white box on white paper whole.
function alphaEven(px, guess, w, h, bg) {
  const n = w * h;
  const dist = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    dist[i] = Math.max(Math.abs(px[o] - bg[0]), Math.abs(px[o + 1] - bg[1]), Math.abs(px[o + 2] - bg[2]));
  }
  const out = new Uint8Array(n);
  const stack = [];
  const open = (i) => {
    if (out[i]) return false;
    const g = guess[i];
    if (g > 0.8) return dist[i] < 2.5 && g < 0.93;
    // a soft shadow is darker than the paper but has no colour of its own
    return dist[i] < 9 + (1 - g) * (1 - g) * 70;
  };
  const visit = (i) => { if (open(i)) { out[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
  }
  const hard = new Float32Array(n);
  for (let i = 0; i < n; i++) hard[i] = out[i] ? 0 : 1;
  // the outline is smoothed and drawn in by a pixel: no steps from the
  // picture's compression, no bright seam on black
  const soft = boxBlur(boxBlur(hard, w, h, 2), w, h, 2);
  for (let i = 0; i < n; i++) soft[i] = ramp(soft[i], 0.52, 0.84) * (guess[i] < 0.06 ? 0 : 1);
  return soft;
}

function alphaBusy(px, guess, w, h) {
  const n = w * h;
  const grey = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) grey[i] = (0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2]) / 255;
  const r = Math.max(4, Math.round(Math.max(w, h) / 110));
  const fine = guided(grey, guess, w, h, r, 0.0008);
  for (let i = 0; i < n; i++) fine[i] = ramp(fine[i], 0.42, 0.8);
  return fine;
}

// colour that bled in from the background is taken out of half-clear pixels
function cleanRim(px, a, w, h, bg) {
  if (!bg) return;
  for (let i = 0, o = 0; i < a.length; i++, o += 4) {
    if (a[i] <= 0.02 || a[i] >= 0.98) continue;
    const k = Math.max(a[i], 0.35);
    for (let c = 0; c < 3; c++) px[o + c] = clamp((px[o + c] - bg[c] * (1 - k)) / k, 0, 255);
  }
}

// Writes the alpha into px. Returns the box around the object, or null when
// nothing sensible was found.
export function matte(px, guess, w, h) {
  const bg = evenBackground(px, w, h);
  const a = bg ? alphaEven(px, guess, w, h, bg) : alphaBusy(px, guess, w, h);
  dropCrumbs(a, w, h);
  cleanRim(px, a, w, h, bg);
  let x0 = w, y0 = h, x1 = -1, y1 = -1, sum = 0;
  for (let i = 0; i < a.length; i++) {
    px[i * 4 + 3] = Math.round(a[i] * 255);
    sum += a[i];
    if (a[i] > 0.1) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const share = sum / a.length;
  if (share < 0.02 || share > 0.985) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, even: Boolean(bg) };
}
