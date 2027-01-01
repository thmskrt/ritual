// ── From a guess to a clean edge ──────────────────────────────────────────
// Turns a picture and the network's coarse map (0…1 per pixel, how likely it
// belongs to the object) into an alpha channel. Pure arithmetic on arrays,
// used by the worker in cutout-worker.js.
//
// Shop pictures stand on paper: there the background is known, so it is
// taken away from the rim inwards and stops at every real edge. The network
// only helps where paper and product have the same colour. Everything else
// follows the network, sharpened along the edges of the picture.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// least squares for a 6-term quadratic surface
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c];
    b[i] /= A[i][i];
  }
  return b;
}
const terms = (x, y) => [1, x, y, x * x, x * y, y * y];

// The paper a product stands on: one colour, or a soft gradient. Returns a
// function (x, y, out) that writes its colour, or null for a busy background.
export function paper(px, w, h) {
  const at = [];
  const step = Math.max(1, Math.floor((w + h) / 500));
  for (const d of [1, 4]) {
    for (let x = 0; x < w; x += step) at.push([x, d], [x, h - 1 - d]);
    for (let y = 0; y < h; y += step) at.push([d, y], [w - 1 - d, y]);
  }
  const col = (p, c) => px[(p[1] * w + p[0]) * 4 + c];
  const med = [0, 1, 2].map((c) => at.map((p) => col(p, c)).sort((a, b) => a - b)[at.length >> 1]);
  const off = (p, f) => Math.max(...[0, 1, 2].map((c) => Math.abs(col(p, c) - f[c])));
  const flat = at.filter((p) => off(p, med) < 7).length / at.length;
  if (flat > 0.7) return (x, y, out) => { out[0] = med[0]; out[1] = med[1]; out[2] = med[2]; };

  // a studio backdrop that gets darker towards the corners
  let keep = at.filter((p) => off(p, med) < 60);
  if (keep.length / at.length < 0.7) return null;
  let fit = null;
  for (let round = 0; round < 3; round++) {
    fit = [0, 1, 2].map((c) => {
      const A = Array.from({ length: 6 }, () => new Array(6).fill(0));
      const b = new Array(6).fill(0);
      for (const p of keep) {
        const t = terms(p[0] / w, p[1] / h);
        for (let i = 0; i < 6; i++) { b[i] += t[i] * col(p, c); for (let j = 0; j < 6; j++) A[i][j] += t[i] * t[j]; }
      }
      for (let i = 1; i < 6; i++) A[i][i] += keep.length * 0.002;
      return solve(A, b);
    });
    if (fit.some((f) => !f)) return null;
    const val = (p) => { const t = terms(p[0] / w, p[1] / h); return fit.map((f) => f.reduce((s, v, i) => s + v * t[i], 0)); };
    const near = at.filter((p) => off(p, val(p)) < 9);
    if (near.length / at.length < 0.7) return null;
    keep = near;
  }
  return (x, y, out) => {
    const t = terms(x / w, y / h);
    for (let c = 0; c < 3; c++) out[c] = clamp(fit[c].reduce((s, v, i) => s + v * t[i], 0), 0, 255);
  };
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

// every connected patch of the pixels for which inside(i) holds
function patches(n, w, inside) {
  const label = new Int32Array(n);
  const list = [null];
  const stack = [];
  for (let s = 0; s < n; s++) {
    if (label[s] || !inside(s)) continue;
    const id = list.length;
    const patch = { size: 0, rim: false, first: s };
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      patch.size++;
      const x = i % w;
      if (x === 0 || x === w - 1 || i < w || i >= n - w) patch.rim = true;
      if (x > 0 && !label[i - 1] && inside(i - 1)) { label[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && !label[i + 1] && inside(i + 1)) { label[i + 1] = id; stack.push(i + 1); }
      if (i >= w && !label[i - w] && inside(i - w)) { label[i - w] = id; stack.push(i - w); }
      if (i < n - w && !label[i + w] && inside(i + w)) { label[i + w] = id; stack.push(i + w); }
    }
    list.push(patch);
  }
  return { label, list };
}

const meanOver = (label, list, v) => {
  const s = new Float64Array(list.length);
  for (let i = 0; i < label.length; i++) if (label[i]) s[label[i]] += v[i];
  return s.map((x, id) => (id ? x / list[id].size : 0));
};

// Loose specks go. What belongs to the product stays, even when it is small
// or stands apart, like a lid beside its jar.
function dropCrumbs(on, guess, w) {
  const { label, list } = patches(on.length, w, (i) => on[i] === 1);
  if (list.length < 2) return;
  const mean = meanOver(label, list, guess);
  const weight = list.map((p, id) => (p ? p.size * (0.15 + mean[id]) : 0));
  const big = Math.max(...weight);
  for (let i = 0; i < on.length; i++) {
    const id = label[i];
    if (id && weight[id] < big && (weight[id] < big * 0.004 || (mean[id] < 0.25 && weight[id] < big * 0.08))) on[i] = 0;
  }
}

// ── On paper ──────────────────────────────────────────────────────────────

function solidOnPaper(px, guess, w, h, bg) {
  const n = w * h;
  const dist = new Float32Array(n); // how far from the paper's colour
  const tint = new Float32Array(n); // how far from a shadow on that paper
  const shade = new Float32Array(n); // how dark, 1 is the paper itself
  const lum = new Float32Array(n);
  const b = [0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      bg(x, y, b);
      const r = px[i * 4], g = px[i * 4 + 1], l = px[i * 4 + 2];
      dist[i] = Math.max(Math.abs(r - b[0]), Math.abs(g - b[1]), Math.abs(l - b[2]));
      const k = (r + g + l) / (b[0] + b[1] + b[2] + 1);
      shade[i] = k;
      tint[i] = k > 1.02 || k < 0.3 ? 99 : Math.max(Math.abs(r - k * b[0]), Math.abs(g - k * b[1]), Math.abs(l - k * b[2]));
      lum[i] = 0.3 * r + 0.59 * g + 0.11 * l;
    }
  }
  // the steepest step to a neighbour two pixels on: an edge, not a shadow
  const calm = boxBlur(lum, w, h, 1);
  const edge = (i) => {
    const x = i % w;
    const l = calm[i - (x > 1 ? 2 : 0)], r = calm[i + (x < w - 2 ? 2 : 0)];
    const u = calm[i >= 2 * w ? i - 2 * w : i], d = calm[i < n - 2 * w ? i + 2 * w : i];
    return Math.max(Math.abs(r - l), Math.abs(d - u));
  };

  const out = new Uint8Array(n);
  const stack = [];
  const open = (i) => {
    const g = guess[i];
    // the same colour as the paper, but the network sees the product there
    if (g > 0.9) return false;
    if (dist[i] < (g > 0.6 ? 3 : 9)) return true;
    // a reflection or the seam of the compression, where no product is
    if (g < 0.15 && tint[i] < 14 && shade[i] > 0.45) return true;
    // a soft shadow: darker paper without an edge
    return g < 0.45 && tint[i] < 7 && edge(i) < 7;
  };
  const visit = (i) => { if (!out[i] && open(i)) { out[i] = 1; stack.push(i); } };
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
  // paper that shows through a handle or between two parts
  const held = patches(n, w, (i) => !out[i] && dist[i] < 6);
  const mean = meanOver(held.label, held.list, guess);
  for (let i = 0; i < n; i++) {
    const id = held.label[i];
    if (id && mean[id] < 0.35 && held.list[id].size > n * 0.0004) out[i] = 1;
  }
  const on = new Uint8Array(n);
  let lost = 0;
  let all = 0;
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    on[i] = 1;
    all++;
    if (guess[i] < 0.1) lost++;
  }
  // much more left standing than the network sees: this was no paper
  if (lost > all * 0.3) return null;
  // where white meets white the outline is a guess: draw it straight
  const wide = boxBlur(boxBlur(Float32Array.from(on), w, h, 5), w, h, 5);
  const calmOn = on.slice();
  for (let i = 0; i < n; i++) if (dist[i] < 30 && wide[i] > 0.02 && wide[i] < 0.98) calmOn[i] = wide[i] > 0.5 ? 1 : 0;
  return calmOn;
}

// ── Anywhere else ─────────────────────────────────────────────────────────

function softAnywhere(px, guess, w, h) {
  const n = w * h;
  const grey = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) grey[i] = (0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2]) / 255;
  const r = Math.max(4, Math.round(Math.max(w, h) / 130));
  const fine = guided(grey, guess, w, h, r, 0.0006);
  for (let i = 0; i < n; i++) fine[i] = ramp(fine[i], 0.34, 0.72);
  return fine;
}

// a dark or pale spot in the middle of a product is part of it
function fillHoles(a, w) {
  const n = a.length;
  const { label, list } = patches(n, w, (i) => a[i] < 0.5);
  for (let i = 0; i < n; i++) if (label[i] && !list[label[i]].rim && list[label[i]].size < n * 0.04) a[i] = 1;
}

// ── The edge ──────────────────────────────────────────────────────────────
// Pixels on the outline are a mix of product and background. The product's
// own colour is carried out from a little further in; on paper the share of
// the mix follows from the colours, elsewhere from the map.

const REACH = 6; // how far in the product's own colour is safe, in pixels

function finishEdge(px, a, w, h, bg) {
  const n = w * h;
  // distance into the product and the nearest pixel that is deep enough
  const deep = new Uint8Array(n).fill(255);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) if (a[i] < 0.5) { deep[i] = 0; queue[tail++] = i; }
  const around = (i, fn) => {
    const x = i % w;
    if (x > 0) fn(i - 1);
    if (x < w - 1) fn(i + 1);
    if (i >= w) fn(i - w);
    if (i < n - w) fn(i + w);
  };
  while (head < tail) {
    const i = queue[head++];
    if (deep[i] > REACH) continue;
    around(i, (j) => { if (deep[j] === 255) { deep[j] = deep[i] + 1; queue[tail++] = j; } });
  }
  const from = new Int32Array(n).fill(-1);
  const gone = new Uint8Array(n);
  head = tail = 0;
  for (let i = 0; i < n; i++) if (deep[i] >= REACH) { from[i] = i; if (deep[i] === REACH) queue[tail++] = i; }
  while (head < tail) {
    const i = queue[head++];
    if (gone[i] >= REACH + 3) continue;
    around(i, (j) => { if (from[j] < 0) { from[j] = from[i]; gone[j] = gone[i] + 1; queue[tail++] = j; } });
  }
  const b = [0, 0, 0];
  const src = px.slice();
  for (let i = 0; i < n; i++) {
    if (deep[i] >= REACH || (deep[i] === 0 && a[i] === 0)) continue;
    const o = i * 4;
    if (from[i] < 0) continue; // a thin part, a string or a handle: as it is
    const f = from[i] * 4;
    if (bg) {
      bg(i % w, (i / w) | 0, b);
      let dot = 0;
      let len = 0;
      for (let c = 0; c < 3; c++) { const d = src[f + c] - b[c]; dot += (src[o + c] - b[c]) * d; len += d * d; }
      const share = dot / (len || 1);
      // only when product and paper differ clearly do the colours tell the
      // mix; otherwise the smooth outline stands
      const trust = ramp(Math.sqrt(len), 40, 110);
      const mix = ramp(share, 0.2, 0.9);
      // further in, only what is nearly paper is a seam
      const want = deep[i] <= 2 ? Math.min(mix, a[i] + 0.3) : share < 0.3 ? 0 : 1;
      a[i] = a[i] * (1 - trust) + want * trust;
    }
    if (a[i] < 0.98 && deep[i] <= 2) for (let c = 0; c < 3; c++) px[o + c] = src[f + c];
  }
}

// Writes the alpha into px. Returns the box around the object, or null when
// nothing sensible was found.
export function matte(px, guess, w, h) {
  const n = w * h;
  let bg = paper(px, w, h);
  const on = bg && solidOnPaper(px, guess, w, h, bg);
  let a;
  if (on) {
    dropCrumbs(on, guess, w);
    // round off the steps of the picture's compression
    a = boxBlur(boxBlur(Float32Array.from(on), w, h, 1), w, h, 1);
    for (let i = 0; i < n; i++) a[i] = ramp(a[i], 0.28, 0.82);
  } else {
    bg = null;
    a = softAnywhere(px, guess, w, h);
    const solid = Uint8Array.from(a, (v) => (v >= 0.3 ? 1 : 0));
    const was = solid.slice();
    dropCrumbs(solid, guess, w);
    for (let i = 0; i < n; i++) if (was[i] && !solid[i]) a[i] = 0;
    fillHoles(a, w);
  }
  finishEdge(px, a, w, h, bg);

  let x0 = w, y0 = h, x1 = -1, y1 = -1, sum = 0;
  for (let i = 0; i < n; i++) {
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
  const share = sum / n;
  if (share < 0.01 || share > 0.985) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, even: Boolean(bg) };
}
