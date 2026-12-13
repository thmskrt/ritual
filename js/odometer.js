// Rolling digits. Each digit is a vertical strip 0–9 that slides into place,
// so a streak going from 29 to 30 visibly turns over like a mechanical counter.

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
      const strip = document.createElement('span');
      strip.className = 'odo-s';
      for (let n = 0; n <= 9; n++) {
        const s = document.createElement('span');
        s.textContent = n;
        strip.appendChild(s);
      }
      col.appendChild(strip);
      el.appendChild(col);
    }
  }

  // leading zeros stay in place but recede, like an engraved counter
  const firstSignificant = Math.min(text.search(/[1-9]/) === -1 ? text.length - 1 : text.search(/[1-9]/), text.length - 1);
  el.querySelectorAll(':scope > .odo-d').forEach((col, i) => {
    col.classList.toggle('lead', i < firstSignificant);
    col.firstElementChild.style.transform = `translateY(${-Number(text[i]) * 10}%)`;
  });
}
