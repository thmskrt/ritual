// Finds the object in a picture, on this device. U²-Net (small) guesses
// where it is, matte.js draws the edge. Loaded only when a picture is added.
import * as ort from '../vendor/cutout/ort.wasm.min.mjs';
import { matte } from './matte.js';

const base = new URL('../vendor/cutout/', import.meta.url).href;
ort.env.wasm.wasmPaths = base;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

let session = null;
const model = () => {
  session ??= ort.InferenceSession.create(`${base}u2netp.onnx`, { executionProviders: ['wasm'] });
  session.catch(() => { session = null; });
  return session;
};

const N = 320;

async function guess(rgba) {
  const s = await model();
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
    const box = matte(px, stretch(await guess(small), w, h), w, h);
    self.postMessage({ id, box, px }, [px.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
