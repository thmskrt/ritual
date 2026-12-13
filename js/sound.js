// Sounds are synthesised, not sampled: a small metal bell built from
// inharmonic partials, the way a lighter lid or a reception bell rings.

let ctx = null;
let master = null;
let enabled = true;
let hapticsEnabled = true;

export function configureFeedback({ sound, haptics }) {
  enabled = sound;
  hapticsEnabled = haptics;
}

function audio() {
  if (!enabled) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const BELL = [
  [1, 1],
  [2.0, 0.42],
  [2.76, 0.32],
  [5.4, 0.12],
  [8.93, 0.05],
];

function bell(freq, when, { decay = 1.2, gain = 0.5 } = {}) {
  const c = ctx;
  const out = c.createGain();
  out.gain.setValueAtTime(0, when);
  out.gain.linearRampToValueAtTime(gain, when + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  out.connect(master);
  for (const [ratio, g] of BELL) {
    const o = c.createOscillator();
    const pg = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * ratio;
    // higher partials die faster, as they do in metal
    pg.gain.setValueAtTime(g, when);
    pg.gain.exponentialRampToValueAtTime(0.0001, when + decay / (1 + ratio * 0.35));
    o.connect(pg).connect(out);
    o.start(when);
    o.stop(when + decay + 0.05);
  }
}

function click(when, { freq = 3800, q = 1.2, gain = 0.35, len = 0.018 } = {}) {
  const c = ctx;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(when);
}

function pad(freqs, when, dur, gain = 0.08) {
  const c = ctx;
  const out = c.createGain();
  out.gain.setValueAtTime(0, when);
  out.gain.linearRampToValueAtTime(gain, when + 0.35);
  out.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  out.connect(lp).connect(master);
  for (const fq of freqs) {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = fq;
    o.connect(out);
    o.start(when);
    o.stop(when + dur + 0.1);
  }
}

function vibrate(pattern) {
  if (hapticsEnabled && navigator.vibrate) navigator.vibrate(pattern);
}

export const feedback = {
  check() {
    vibrate(9);
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    click(t);
    bell(2637, t + 0.008, { decay: 0.45, gain: 0.32 });
  },
  uncheck() {
    vibrate(5);
    if (!audio()) return;
    click(ctx.currentTime + 0.01, { freq: 900, q: 0.8, gain: 0.25, len: 0.03 });
  },
  dayComplete() {
    vibrate([10, 50, 16]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.05;
    bell(1318.5, t, { decay: 1.8, gain: 0.42 });
    bell(1975.5, t + 0.11, { decay: 2.0, gain: 0.34 });
  },
  rescue() {
    vibrate([8, 40, 8, 40, 14]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.02;
    bell(1568, t, { decay: 1.0, gain: 0.3 });
    bell(2093, t + 0.09, { decay: 1.4, gain: 0.3 });
  },
  upgrade() {
    vibrate([18, 70, 18, 70, 40]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.05;
    pad([82.4, 123.5, 164.8], t, 3.4, 0.09);
    [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => bell(f, t + 0.18 + i * 0.13, { decay: 2.6, gain: 0.3 }));
  },
  soft() {
    if (!audio()) return;
    click(ctx.currentTime + 0.01, { freq: 2400, q: 2, gain: 0.12, len: 0.012 });
  },
};
