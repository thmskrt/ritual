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
    master.gain.value = 0.17;
    // everything passes a gentle low-pass: warmth instead of glitter
    const warm = ctx.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = 2600;
    warm.Q.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    master.connect(warm).connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// soft partials: the bell is struck with felt, not metal
const BELL = [
  [1, 1],
  [2.0, 0.3],
  [2.76, 0.16],
  [5.4, 0.04],
  [8.93, 0.012],
];

function bell(freq, when, { decay = 1.2, gain = 0.5 } = {}) {
  const c = ctx;
  const out = c.createGain();
  out.gain.setValueAtTime(0, when);
  out.gain.linearRampToValueAtTime(gain * 0.8, when + 0.014);
  out.gain.exponentialRampToValueAtTime(0.0001, when + decay * 1.15);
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
    o.stop(when + decay * 1.15 + 0.05);
  }
}

function click(when, { freq = 3800, q = 1.2, gain = 0.35, len = 0.018 } = {}) {
  const c = ctx;
  // ticks are muted: lower, broader and quieter than written
  freq = Math.min(freq, 3200) * 0.6;
  q = Math.min(q, 1.2) * 0.7;
  gain *= 0.4;
  len *= 1.3;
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

// Safari on iPhone has no vibrate(). Since iOS 18 a native switch control
// plays the system haptic when it toggles, so a hidden one is flipped instead.
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function tick() {
  try {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch {
    /* no haptics then */
  }
}

function vibrate(pattern) {
  if (!hapticsEnabled) return;
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
    return;
  }
  if (!isIOS) return;
  // pulses of a pattern become separate ticks
  const p = Array.isArray(pattern) ? pattern : [pattern];
  let t = 0;
  p.forEach((d, i) => {
    if (i % 2 === 0) (t === 0 ? tick() : setTimeout(tick, t));
    t += d;
  });
}

// A low, short body blow: the stamp landing on paper.
function thump(when, { from = 170, to = 46, gain = 0.9, len = 0.16 } = {}) {
  const c = ctx;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(from, when);
  o.frequency.exponentialRampToValueAtTime(to, when + len);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain * 0.6, when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len * 1.1);
  o.connect(g).connect(master);
  o.start(when);
  o.stop(when + len + 0.05);
}

// Filtered noise that rises in pitch and volume: tension before the reveal.
function riser(when, dur, gain = 0.09) {
  const c = ctx;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 2.2;
  f.frequency.setValueAtTime(260, when);
  f.frequency.exponentialRampToValueAtTime(2400, when + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + dur * 0.96);
  g.gain.linearRampToValueAtTime(0, when + dur);
  src.connect(f).connect(g).connect(master);
  src.start(when);
}

// Each ritual of the day rings one step higher, so a full day climbs a scale.
// an octave lower than a reception bell, so it rings rather than pings
const LADDER = [659.3, 740, 830.6, 880, 987.8, 1108.7, 1244.5, 1318.5];

export const feedback = {
  // finger lands on a seal: a crisp tick before anything happens
  press() {
    vibrate(4);
  },
  check(n = 1, total = 1) {
    vibrate(Math.min(8 + n * 4, 28));
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    thump(t, { gain: 0.55 + Math.min(n, 6) * 0.05 });
    click(t, { freq: 3200, gain: 0.3 });
    const step = total > 1 ? Math.round(((n - 1) / (total - 1)) * (LADDER.length - 2)) : 0;
    bell(LADDER[Math.min(step, LADDER.length - 1)], t + 0.012, { decay: 0.6, gain: 0.32 });
  },
  uncheck() {
    vibrate(5);
    if (!audio()) return;
    click(ctx.currentTime + 0.01, { freq: 900, q: 0.8, gain: 0.25, len: 0.03 });
  },
  dayComplete() {
    vibrate([16, 45, 16, 45, 34]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.03;
    thump(t, { from: 120, to: 36, gain: 1, len: 0.32 });
    pad([82.4, 123.5, 164.8], t, 2.6, 0.07);
    [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => bell(f, t + 0.02 + i * 0.075, { decay: 2.4 - i * 0.2, gain: 0.3 }));
  },
  rescue() {
    vibrate([10, 40, 10, 40, 22]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.02;
    thump(t, { gain: 0.7 });
    bell(784, t, { decay: 1.2, gain: 0.28 });
    bell(1046.5, t + 0.1, { decay: 1.6, gain: 0.28 });
  },
  // the build-up before an upgrade: rising hiss, ticks that come faster
  tension(ms) {
    const ticks = [0, 0.3, 0.52, 0.68, 0.79, 0.87, 0.93, 0.97];
    ticks.forEach((f) => setTimeout(() => vibrate(6), f * ms));
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    riser(t, ms / 1000);
    ticks.forEach((f, i) => click(t + (f * ms) / 1000, { freq: 1800 + i * 380, q: 3, gain: 0.12 + i * 0.02, len: 0.012 }));
  },
  upgrade() {
    vibrate([30, 60, 18, 60, 40]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    thump(t, { from: 140, to: 30, gain: 1, len: 0.5 });
    click(t, { freq: 1400, q: 0.6, gain: 0.5, len: 0.08 });
    pad([82.4, 123.5, 164.8], t, 3.6, 0.1);
    [659.3, 830.6, 987.8, 1318.5, 1975.5].forEach((f, i) => bell(f, t + 0.08 + i * 0.09, { decay: 2.8, gain: 0.3 }));
  },
  // a single tier diamond being set
  stamp() {
    vibrate(10);
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    thump(t, { from: 220, to: 80, gain: 0.35, len: 0.08 });
    click(t, { freq: 4200, gain: 0.18, len: 0.01 });
  },
  // a step towards an amount: a soft drop on the same scale as the checks,
  // an octave lower, climbing as the level rises
  fill(p = 0, combo = 1) {
    vibrate(6 + Math.round(p * 8));
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    thump(t, { from: 210, to: 90, gain: 0.26 + Math.min(combo, 4) * 0.03, len: 0.07 });
    const i = Math.round(p * (LADDER.length - 2));
    bell(LADDER[i] / 2, t + 0.006, { decay: 0.45, gain: 0.2 });
  },
  soft() {
    if (!audio()) return;
    click(ctx.currentTime + 0.01, { freq: 2400, q: 2, gain: 0.12, len: 0.012 });
  },
};
