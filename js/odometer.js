// Rolling digits. Each digit is a drum 0–9 driven by a spring, so a streak
// going from 29 to 30 visibly turns over like a mechanical counter: it
// carries momentum, runs a touch past its mark and settles back.

import { Spring } from './spring.js';

// the drum: 9 above the 0 and a 0 below the 9, so an overshoot shows the
// neighbouring figure instead of empty space
const DRUM = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const STEP = 100 / DRUM.length;

function drum(col) {
  const strip = document.createElement('span');
  strip.className = 'odo-s';
  for (const n of DRUM) {
    const s = document.createElement('span');
    s.textContent = n;
    strip.appendChild(s);
  }
  col.appendChild(strip);
  strip._spring = null;
  return strip;
}

export function setOdometer(el, value, minDigits = 1) {
  const text = String(Math.max(0, value | 0)).padStart(minDigits, '0');
  const cols = el.querySelectorAll(':scope > .odo-d');

  if (!el.classList.contains('odo')) {
    el.classList.add('odo');
    el.setAttribute('role', 'img');
  }
  el.setAttribute('aria-label', String(value));

  if (cols.length !== text.length) {
    el.textContent = '';
    for (let i = 0; i < text.length; i++) {
      const col = document.createElement('span');
      col.className = 'odo-d';
      col.setAttribute('aria-hidden', 'true');
      drum(col);
      el.appendChild(col);
    }
  }

  // leading zeros stay in place but recede, like an engraved counter
  const firstSignificant = Math.min(text.search(/[1-9]/) === -1 ? text.length - 1 : text.search(/[1-9]/), text.length - 1);
  el.querySelectorAll(':scope > .odo-d').forEach((col, i) => {
    col.classList.toggle('lead', i < firstSignificant);
    const strip = col.firstElementChild;
    const digit = Number(text[i]);
    if (!strip._spring) {
      strip._spring = new Spring(digit, {
        response: 0.62,
        bounce: 0.24,
        precision: 0.002,
        onUpdate: (v) => {
          strip.style.transform = `translateY(${-(v + 1) * STEP}%)`;
        },
      }).set(digit);
    } else {
      strip._spring.to(digit);
    }
  });
}
