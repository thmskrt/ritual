// Springs instead of easing curves. A spring keeps its velocity when it is
// retargeted mid-flight, so motion never jumps, and it comes to rest the way
// physical things do: with momentum, a little overshoot, and a settle.
//
// Configured like iOS springs:
//   response – seconds for one undamped oscillation (how quick it feels)
//   bounce   – 0 is no overshoot, 0.3 is lively, 0.5 is very springy

const reduce = typeof matchMedia === 'function'
  ? matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

export function stiffnessDamping(response = 0.5, bounce = 0) {
  const k = ((2 * Math.PI) / response) ** 2;
  const c = (4 * Math.PI * (1 - bounce)) / response;
  return { k, c };
}

const active = new Set();
const pending = new Set();
let raf = 0;
let last = 0;
let inFrame = false;

function frame(now) {
  const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000));
  last = now;
  inFrame = true;
  for (const s of [...active]) s._advance(dt);
  inFrame = false;
  flush();
  raf = active.size || pending.size ? requestAnimationFrame(frame) : 0;
}

function run() {
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}

function flush() {
  const fns = [...pending];
  pending.clear();
  for (const fn of fns) fn();
}

// Run fn once at the end of the current (or next) animation frame, however
// many springs asked for it. Lets several springs share one style write.
export function schedule(fn) {
  pending.add(fn);
  if (!inFrame) run();
}

export class Spring {
  constructor(value = 0, { response = 0.5, bounce = 0, precision = 0.001, onUpdate, onRest } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.precision = precision;
    this.onUpdate = onUpdate;
    this.onRest = onRest;
    this.config(response, bounce);
  }

  config(response, bounce = 0) {
    const { k, c } = stiffnessDamping(response, bounce);
    this.k = k;
    this.c = c;
    return this;
  }

  // Move towards a target, optionally starting with a given velocity.
  to(target, velocity) {
    this.target = target;
    if (velocity !== undefined) this.velocity = velocity;
    if (reduce.matches) return this.set(target);
    active.add(this);
    run();
    return this;
  }

  // Jump without motion.
  set(value) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    active.delete(this);
    this.onUpdate?.(value, this);
    return this;
  }

  // Add velocity, as if struck.
  kick(dv) {
    if (reduce.matches) return this;
    this.velocity += dv;
    active.add(this);
    run();
    return this;
  }

  get moving() {
    return active.has(this);
  }

  _advance(dt) {
    // fixed sub-steps keep stiff springs stable at any frame rate
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.value - this.target) - this.c * this.velocity;
      this.velocity += a * h;
      this.value += this.velocity * h;
    }
    const resting = Math.abs(this.velocity) < this.precision * 12 && Math.abs(this.value - this.target) < this.precision;
    if (resting) {
      this.value = this.target;
      this.velocity = 0;
      active.delete(this);
    }
    this.onUpdate?.(this.value, this);
    if (resting) this.onRest?.(this);
  }
}

// A spring curve as a CSS linear() easing, for transitions that stay in CSS.
export function springEasing(response, bounce, points = 48) {
  const { k, c } = stiffnessDamping(response, bounce);
  let x = 0;
  let v = 0;
  const h = 1 / 960;
  const samples = [0];
  let t = 0;
  // simulate until settled, then resample evenly
  const trace = [[0, 0]];
  while (t < 6) {
    for (let i = 0; i < 8; i++) {
      v += (-k * (x - 1) - c * v) * h;
      x += v * h;
      t += h;
    }
    trace.push([t, x]);
    if (Math.abs(x - 1) < 0.0008 && Math.abs(v) < 0.01) break;
  }
  const end = trace[trace.length - 1][0];
  let j = 0;
  for (let p = 1; p < points; p++) {
    const tt = (p / points) * end;
    while (trace[j + 1][0] < tt) j++;
    const [t0, x0] = trace[j];
    const [t1, x1] = trace[j + 1];
    samples.push(x0 + ((x1 - x0) * (tt - t0)) / (t1 - t0));
  }
  samples.push(1);
  return { easing: `linear(${samples.map((s) => +s.toFixed(4)).join(', ')})`, duration: end };
}

// ── Motion presets ────────────────────────────────────────────────────────
// Every value that sets how the interface moves is a fraction of π, so the
// whole system shares one rhythm: π/6 s under the finger, π/4 s for most
// things, π/3 s for arrivals. Bounce is either none or 1/π² (about a tenth),
// which reads as weight rather than play.
export const MOTION = {
  quick: { response: Math.PI / 6, bounce: 0 },
  smooth: { response: Math.PI / 4, bounce: 0 },
  soft: { response: Math.PI / 4, bounce: 1 / Math.PI ** 2 },
  slow: { response: Math.PI / 3, bounce: 0 },
  settle: { response: Math.PI / 3, bounce: 1 / Math.PI ** 2 },
};
