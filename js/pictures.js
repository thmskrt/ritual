// ── The person's own pictures ─────────────────────────────────────────────
// Kept on this device in IndexedDB, never sent anywhere. One record per
// ritual or list entry: { orig, cut, useCut }. `cut` has no background.

const DB = 'ritual-pictures';
const STORE = 'pictures';
const cache = new Map(); // id → { orig, cut, useCut, url }
let dbp = null;

function open() {
  dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const out = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(out?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

// Bytes rather than blobs: older iOS versions lose blobs kept in IndexedDB.
const pack = async (blob) => (blob ? { type: blob.type, data: await blob.arrayBuffer() } : null);
const unpack = (p) => (p ? new Blob([p.data], { type: p.type }) : null);

function remember(id, rec) {
  const old = cache.get(id);
  if (old) URL.revokeObjectURL(old.url);
  const shown = rec.useCut && rec.cut ? rec.cut : rec.orig;
  cache.set(id, { ...rec, url: URL.createObjectURL(shown) });
}

export async function loadPictures() {
  try {
    const db = await open();
    await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).openCursor();
      r.onsuccess = () => {
        const c = r.result;
        if (!c) return resolve();
        remember(String(c.key), { orig: unpack(c.value.orig), cut: unpack(c.value.cut), useCut: c.value.useCut });
        c.continue();
      };
      r.onerror = () => reject(r.error);
    });
  } catch { /* no storage: the built-in shots stand in */ }
}

// { url, isCut } or null
export function picture(id) {
  const p = cache.get(id);
  return p ? { url: p.url, isCut: Boolean(p.useCut && p.cut), rec: p } : null;
}

export async function savePicture(id, { orig, cut, useCut }) {
  const rec = { orig: await pack(orig), cut: await pack(cut), useCut: Boolean(useCut && cut) };
  await run('readwrite', (s) => s.put(rec, id));
  remember(id, { orig, cut, useCut: rec.useCut });
  // ask the browser not to clear them when space runs low
  navigator.storage?.persist?.().catch(() => {});
}

export async function removePicture(id) {
  await run('readwrite', (s) => s.delete(id));
  const old = cache.get(id);
  if (old) URL.revokeObjectURL(old.url);
  cache.delete(id);
}

// pictures of rituals and entries that no longer exist
export async function keepOnly(ids) {
  for (const id of [...cache.keys()]) if (!ids.has(id)) await removePicture(id).catch(() => {});
}

export async function clearPictures() {
  await run('readwrite', (s) => s.clear()).catch(() => {});
  cache.forEach((p) => URL.revokeObjectURL(p.url));
  cache.clear();
}

// ── Export and import ─────────────────────────────────────────────────────

const toDataURL = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

export function fromDataURL(url) {
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(url));
  if (!m) return null;
  const bin = atob(m[2].replace(/\s/g, ''));
  return new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: m[1] });
}

export async function exportPictures() {
  const out = {};
  for (const [id, p] of cache) {
    out[id] = { orig: await toDataURL(p.orig), ...(p.cut ? { cut: await toDataURL(p.cut) } : {}), useCut: p.useCut };
  }
  return out;
}

export async function importPictures(all) {
  let n = 0;
  for (const [id, p] of Object.entries(all && typeof all === 'object' ? all : {})) {
    const orig = fromDataURL(p?.orig);
    if (!orig) continue;
    await savePicture(id, { orig, cut: fromDataURL(p.cut), useCut: p.useCut !== false });
    n++;
  }
  return n;
}
