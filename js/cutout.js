// ── Adding a picture ──────────────────────────────────────────────────────
// Reads whatever the person pasted or picked, shrinks it, and takes the
// background away in a worker.

const SIDE = 1100;

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const toBlob = (c, type, q) => new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild'))), type, q));
// Safari writes no WebP; it answers with a PNG, which is fine
const keepAlpha = (c) => toBlob(c, 'image/webp', 0.9);

async function decode(blob, side = SIDE) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error('Bild');
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = canvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)));
    c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// a smaller JPEG of any picture the browser can open
export const shrink = async (blob, side) => toBlob(await decode(blob, side), 'image/jpeg', 0.85);

function crop(c, box) {
  const o = canvas(box.w, box.h);
  o.getContext('2d').drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return o;
}

// a picture that already comes without background ("Motiv kopieren" on iOS)
function clearBox({ data, width: w, height: h }) {
  let clear = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] < 20) { clear++; continue; }
    const x = i % w;
    const y = (i / w) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return clear > w * h * 0.04 && x1 >= 0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
}

let worker = null;
let seq = 0;
const waiting = new Map();

function ask(msg, transfer, onMore) {
  if (!worker) {
    worker = new Worker(new URL('./cutout-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      if (data.more) return w?.onMore?.();
      waiting.delete(data.id);
      data.error ? w?.reject(new Error(data.error)) : w?.resolve(data);
    };
    worker.onerror = () => {
      waiting.forEach((w) => w.reject(new Error('worker')));
      waiting.clear();
      worker = null;
    };
  }
  return new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject, onMore });
    worker.postMessage({ id, ...msg }, transfer);
  });
}

// { orig, cut } as blobs; cut is null when no object could be made out.
// `failed` is set when the cut-out could not be loaded. onMore() is called when
// the large network is needed, which takes longer the first time.
export async function prepare(blob, onMore) {
  const c = await decode(blob);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const ready = clearBox(data);
  if (ready) {
    const cut = await keepAlpha(crop(c, ready));
    return { orig: cut, cut };
  }
  const flat = canvas(c.width, c.height);
  const fx = flat.getContext('2d');
  fx.fillStyle = '#fff';
  fx.fillRect(0, 0, c.width, c.height);
  fx.drawImage(c, 0, 0);
  const orig = await toBlob(flat, 'image/jpeg', 0.88);
  try {
    const s = canvas(320, 320);
    const sx = s.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingQuality = 'high';
    sx.drawImage(flat, 0, 0, 320, 320);
    const small = sx.getImageData(0, 0, 320, 320).data;
    const px = fx.getImageData(0, 0, c.width, c.height).data;
    const res = await ask({ px, small, w: c.width, h: c.height }, [px.buffer, small.buffer], onMore);
    if (!res.box) return { orig, cut: null };
    ctx.putImageData(new ImageData(new Uint8ClampedArray(res.px.buffer), c.width, c.height), 0, 0);
    return { orig, cut: await keepAlpha(crop(c, res.box)) };
  } catch {
    return { orig, cut: null, failed: true };
  }
}

// the picture on the clipboard: a blob, 'link' when there is only an address,
// or null
export async function fromClipboard() {
  const items = await navigator.clipboard.read();
  for (const it of items) {
    const type = it.types.find((t) => t.startsWith('image/'));
    if (type) return it.getType(type);
  }
  // some browsers copy the picture as markup with the data inside
  for (const it of items) {
    if (!it.types.includes('text/html')) continue;
    const src = /<img[^>]+src="(data:image\/[^"]+)"/i.exec(await (await it.getType('text/html')).text())?.[1];
    if (src) return (await fetch(src)).blob();
  }
  return items.length ? 'link' : null;
}
