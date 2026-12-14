// Sounds are synthesised, not sampled: soft blobs, a pure tone that swells up
// to its pitch like a bubble rising and is gone a breath later. No noise, no
// metal, nothing sharp.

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
    master.gain.value = 0.3;
    // everything passes a gentle low-pass, so even the top of a blob is round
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
    o.type = 'sine';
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

// A blob: a sine that slides up into its note (or down out of it) with a
// rounded attack and a short, soft tail, and a whisper of its octave.
function blob(freq, when, { gain = 0.5, len = 0.14, down = false } = {}) {
  const c = ctx;
  const o = c.createOscillator();
  const o2 = c.createOscillator();
  const g = c.createGain();
  const g2 = c.createGain();
  o.type = 'sine';
  o2.type = 'sine';
  const from = down ? freq * 1.35 : freq * 0.58;
  const to = down ? freq * 0.7 : freq;
  o.frequency.setValueAtTime(from, when);
  o.frequency.exponentialRampToValueAtTime(to, when + len * 0.38);
  o2.frequency.setValueAtTime(from * 2, when);
  o2.frequency.exponentialRampToValueAtTime(to * 2, when + len * 0.38);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  g2.gain.value = 0.06;
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(master);
  o.start(when);
  o2.start(when);
  o.stop(when + len + 0.03);
  o2.stop(when + len + 0.03);
}

// Each ritual of the day pops one step higher, up a pentatonic scale, so a
// full day climbs it and any order of notes sounds right.
const LADDER = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5];
const PENTA = (i) => LADDER[Math.max(0, Math.min(LADDER.length - 1, i))];

export const feedback = {
  // finger lands on a seal: only a touch, no sound
  press() {
    vibrate(4);
  },
  check(n = 1, total = 1) {
    vibrate(Math.min(8 + n * 3, 22));
    if (!audio()) return;
    const step = total > 1 ? Math.round(((n - 1) / (total - 1)) * (LADDER.length - 3)) : 0;
    const t = ctx.currentTime + 0.01;
    blob(PENTA(step), t, { gain: 0.5, len: 0.16 });
    blob(PENTA(step + 2), t + 0.07, { gain: 0.22, len: 0.12 });
  },
  uncheck() {
    vibrate(5);
    if (!audio()) return;
    blob(440, ctx.currentTime + 0.01, { gain: 0.26, len: 0.12, down: true });
  },
  dayComplete() {
    vibrate([14, 50, 14, 50, 26]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.03;
    [0, 2, 3, 5, 7].forEach((i, k) => blob(PENTA(i), t + k * 0.085, { gain: 0.42 - k * 0.03, len: 0.2 }));
    pad([130.8, 196, 261.6], t, 1.8, 0.035);
  },
  rescue() {
    vibrate([10, 40, 10, 40, 20]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.02;
    blob(PENTA(1), t, { gain: 0.4, len: 0.16 });
    blob(PENTA(4), t + 0.1, { gain: 0.38, len: 0.2 });
  },
  // the build-up before an upgrade: bubbles that rise and come faster
  tension(ms) {
    const ticks = [0, 0.3, 0.52, 0.68, 0.79, 0.87, 0.93, 0.97];
    ticks.forEach((f) => setTimeout(() => vibrate(5), f * ms));
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    ticks.forEach((f, i) => blob(PENTA(i) / 2, t + (f * ms) / 1000, { gain: 0.14 + i * 0.025, len: 0.1 }));
  },
  upgrade() {
    vibrate([24, 60, 16, 60, 34]);
    if (!audio()) return;
    const t = ctx.currentTime + 0.01;
    [0, 2, 4, 5, 7].forEach((i, k) => blob(PENTA(i), t + 0.04 + k * 0.1, { gain: 0.44, len: 0.24 }));
    blob(PENTA(7) * 2, t + 0.6, { gain: 0.2, len: 0.3 });
    pad([130.8, 196, 261.6, 329.6], t, 2.8, 0.05);
  },
  // a single tier being set
  stamp() {
    vibrate(8);
    if (!audio()) return;
    blob(392, ctx.currentTime + 0.01, { gain: 0.3, len: 0.12 });
  },
  // a step towards an amount: a small blob that rises with the level
  fill(p = 0, combo = 1) {
    vibrate(5 + Math.round(p * 7));
    if (!audio()) return;
    const i = Math.round(p * (LADDER.length - 1));
    blob(PENTA(i), ctx.currentTime + 0.01, { gain: 0.3 + Math.min(combo, 4) * 0.03, len: 0.12 });
  },
  soft() {
    if (!audio()) return;
    blob(784, ctx.currentTime + 0.01, { gain: 0.12, len: 0.08 });
  },
};
