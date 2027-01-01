// Finds the object in a picture, on this device. A small network (U²-Net p)
// is enough for shop pictures on paper, where matte.js draws the edge from the
// picture itself. Only a busy background asks for the large one (Silueta).
// Both are loaded when they are first needed.
import * as ort from '../vendor/cutout/ort.wasm.min.mjs';
import { matte } from './matte.js';

const base = new URL('../vendor/cutout/', import.meta.url).href;
ort.env.wasm.wasmPaths = base;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

const sessions = {};
const model = (name) => {
  sessions[name] ??= ort.InferenceSession.create(`${base}${name}.onnx`, { executionProviders: ['wasm'] });
  sessions[name].catch(() => { delete sessions[name]; });
  return sessions[name];
};

const N = 320;

async function guess(name, rgba) {
  const s = await model(name);
  const x = new Float32Array(3 * N * N);
  let max = 1;
  for (let i = 0; i < rgba.length; i += 4) max = Math.max(max, rgba[i], rgba[i + 1], rgba[i + 2]);
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (rgba[i * 4 + c] / max - mean[c]) / std[c];
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) });
  const y = out[s.outputNames[0]].data;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; }
  return Float32Array.from(y, (v) => (v - lo) / (hi - lo || 1));
}

// bilinear, from the network's square back to the picture
function stretch(map, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, Math.min(N - 1.001, ((y + 0.5) / h) * N - 0.5));
    const y0 = fy | 0;
    const ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(N - 1.001, ((x + 0.5) / w) * N - 0.5));
      const x0 = fx | 0;
      const tx = fx - x0;
      const i = y0 * N + x0;
      out[y * w + x] = (map[i] * (1 - tx) + map[i + 1] * tx) * (1 - ty) + (map[i + N] * (1 - tx) + map[i + N + 1] * tx) * ty;
    }
  }
  return out;
}

self.onmessage = async ({ data: { id, px, small, w, h } }) => {
  try {
    let out = px.slice();
    let box = matte(out, stretch(await guess('u2netp', small), w, h), w, h);
    if (!box?.even) {
      self.postMessage({ id, more: true });
      try {
        const again = px.slice();
        const better = matte(again, stretch(await guess('silueta', small), w, h), w, h);
        if (better) { out = again; box = better; }
      } catch { /* offline or short of memory: the small one's answer stands */ }
    }
    self.postMessage({ id, box, px: out }, [out.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
