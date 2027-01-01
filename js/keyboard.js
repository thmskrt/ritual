import { typed } from './digits.js';
import { feedback } from './sound.js';

// ── Typing ────────────────────────────────────────────────────────────────
// A browser lays the keyboard over the page and then pushes the whole page
// around to show the field. An app does neither: its sheet stands on top of
// the keyboard and only its own content scrolls. Numbers have nothing to do
// with the system keyboard or with focus: the app itself knows which number
// is being typed, so the browser has no say in it.

const touch = matchMedia('(pointer: coarse)').matches;
const vv = window.visualViewport;
const TEXT = 'input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea';

const isText = (el) => Boolean(el?.matches?.(TEXT) && !el.readOnly);
const isNumber = (el) => Boolean(el?._pad);

// ── The sheet stands on the keyboard ──────────────────────────────────────

let lifted = null;
let liftedBy = 0;
let known = 0; // how high the keyboard was last time

function lift(sheet, px) {
  if (lifted && lifted !== sheet) { lifted.style.removeProperty('--kb'); lifted.style.removeProperty('--vt'); lifted.classList.remove('has-kb'); }
  lifted = px > 0 ? sheet : null;
  liftedBy = px;
  if (!sheet) return;
  px > 0 ? sheet.style.setProperty('--kb', `${Math.round(px)}px`) : sheet.style.removeProperty('--kb');
  if (!px) sheet.style.removeProperty('--vt');
  sheet.classList.toggle('has-kb', px > 0);
}
export const keyboardHeight = (sheet) => (sheet === lifted ? liftedBy : 0);

// Only the heights count. iOS also pushes the view up while the keyboard
// opens, and that must not look as if there were less keyboard.
const covered = () => {
  const px = vv ? document.documentElement.clientHeight - vv.height * vv.scale : 0;
  return px > 80 ? px : 0;
};

// the field stays visible inside what scrolls around it, and only that moves
export function reveal(el) {
  const box = el.closest('.sheet-body');
  if (!box) return;
  const a = box.getBoundingClientRect();
  const r = (el.closest('.edit-item, .field, .row') ?? el).getBoundingClientRect();
  if (r.top >= a.top + 8 && r.bottom <= a.bottom - 12) return;
  box.scrollBy({ top: r.top - a.top - (a.height - r.height) / 2, behavior: 'smooth' });
}

// once the sheet has its new size
const showSoon = (el) => setTimeout(() => { if (document.activeElement === el || field === el) reveal(el); }, 300);

let again = [];
function settle() {
  again.forEach(clearTimeout);
  measure();
  // iOS reports the keyboard once and keeps moving things afterwards
  again = [120, 350].map((ms) => setTimeout(measure, ms)).concat(setTimeout(() => measure(true), 700));
}

function measure(last) {
  const el = document.activeElement;
  // whatever the browser pushed away comes back
  if (window.scrollX || window.scrollY || vv?.offsetTop) window.scrollTo(0, 0);
  const px = isText(el) ? covered() : 0;
  if (!dock || isText(el)) {
    const grew = px && px !== liftedBy;
    if (isText(el)) known = px;
    lift(el?.closest?.('dialog') ?? lifted, px);
    if (grew) showSoon(el);
  }
  // and if it does not come back, the sheet goes along
  const off = last && px ? Math.round(vv.offsetTop) : 0;
  if (!lifted) return;
  if (off) lifted.style.setProperty('--vt', `${off}px`);
  else if (!vv?.offsetTop) lifted.style.removeProperty('--vt');
}
vv?.addEventListener('resize', settle);
vv?.addEventListener('scroll', () => measure());

document.addEventListener('focusin', (e) => {
  if (!isText(e.target)) return;
  // from our keys straight to the keyboard, without sinking in between
  const sheet = dock?.parentElement;
  const swap = Boolean(sheet && known);
  stopNumber(swap);
  if (swap) { lift(sheet, known); showSoon(e.target); } else settle();
});
document.addEventListener('focusout', () => setTimeout(() => { if (!isText(document.activeElement)) settle(); }, 0));

// A tap on a field focuses it here, because the browser's own way scrolls the
// page. Once it has the focus, taps are left alone and move the cursor.
if (touch) {
  let at = null;
  document.addEventListener('touchstart', (e) => { at = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    if (!at || Math.hypot(t.clientX - at[0], t.clientY - at[1]) > 10) return;
    const input = e.target.closest?.(TEXT) ?? e.target.closest?.('label')?.querySelector(TEXT);
    if (isNumber(input)) {
      if (e.cancelable) e.preventDefault();
      startNumber(input);
    } else if (!input) {
      // a tap next to the keys puts them away, after the tap has done its work
      if (dock && !dock.contains(e.target)) setTimeout(() => stopNumber(), 60);
    } else if (document.activeElement !== input) {
      if (e.cancelable) e.preventDefault();
      input.focus({ preventScroll: true });
    }
  }, { passive: false });
  // taps that come without a finger (VoiceOver)
  document.addEventListener('click', (e) => { if (isNumber(e.target)) startNumber(e.target); });
}

// Only lists scroll. Everything else holds still under the finger, and a
// drag through a list puts the keyboard away.
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) { if (e.cancelable) e.preventDefault(); return; }
  const el = document.activeElement;
  if (el === e.target && isText(el) && el.selectionStart !== el.selectionEnd) return;
  const box = e.target.closest?.('.sheet-body, .page-body, .screen');
  if ((!box || box.scrollHeight <= box.clientHeight) && e.cancelable) e.preventDefault();
}, { passive: false });
document.addEventListener('scroll', (e) => {
  if (touch && dragging && e.target.matches?.('.sheet-body') && isText(document.activeElement)) document.activeElement.blur();
}, { passive: true, capture: true });
let dragging = false;
document.addEventListener('touchmove', () => { dragging = true; }, { passive: true });
document.addEventListener('touchend', () => { dragging = false; }, { passive: true });

// Return is done.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && isText(e.target) && !e.defaultPrevented && !e.target.form) e.target.blur();
});

// Opens a sheet with the keyboard already up. The keyboard only comes while
// the tap is being handled, but a field that is still sliding gets a stray
// cursor: a hidden one holds the keyboard until the sheet has arrived.
export function typeInto(field) {
  if (isNumber(field)) return startNumber(field);
  if (!touch) return field.focus({ preventScroll: true });
  const sheet = field.closest('dialog');
  const hold = document.createElement('input');
  hold.className = 'kb-hold';
  hold.setAttribute('aria-hidden', 'true');
  hold.tabIndex = -1;
  hold.autocomplete = 'off';
  sheet.append(hold);
  hold.focus({ preventScroll: true });
  setTimeout(() => {
    if (document.activeElement === hold && sheet.open) field.focus({ preventScroll: true });
    hold.remove();
  }, 340);
}

// ── The app's own number keys ─────────────────────────────────────────────

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];
const DEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.300 5.500h10.200a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8.300L2.800 12z"/><path d="m11 9.500 5 5m0-5-5 5"/></svg>';

let dock = null; // the keys below a sheet, while a number in it is being typed
let field = null;

function enter(el, key) {
  const v = typed(el.value, key, el._fresh);
  el._fresh = false;
  el.classList.remove('is-fresh');
  el.value = v;
  caret(el);
  feedback.press();
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function keys(target) {
  const pad = document.createElement('div');
  pad.className = 'pad no-drag';
  for (const k of KEYS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = 'pad-key';
    if (k === 'del') { b.innerHTML = DEL; b.setAttribute('aria-label', 'Löschen'); } else b.textContent = k;
    let held = 0;
    const press = () => { const el = target(); if (el) enter(el, k); };
    // at once under the finger, and nothing else happens with this touch
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      b.classList.add('is-down');
      press();
      if (k === 'del') { const run = () => { press(); held = setTimeout(run, 90); }; held = setTimeout(run, 420); }
    }, { passive: false });
    for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, () => { clearTimeout(held); b.classList.remove('is-down'); });
    b.addEventListener('click', press);
    pad.append(b);
  }
  return pad;
}

// keys that belong to a sheet with a single number
export const numberPad = (el) => { el._inline = true; return touch ? keys(() => el) : ''; };

function openPad(el) {
  const sheet = el.closest('dialog');
  if (dock?.parentElement !== sheet) {
    closePad(true);
    dock = document.createElement('div');
    dock.className = 'pad-dock';
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'pad-done';
    done.textContent = 'Fertig';
    done.addEventListener('click', () => stopNumber());
    dock.append(done, keys(() => field));
    sheet.append(dock);
  }
  lift(sheet, dock.offsetHeight);
  showSoon(el);
}

function closePad(keep) {
  if (!dock) return;
  const old = dock;
  dock = null;
  if (!keep) lift(old.parentElement, 0);
  setTimeout(() => old.remove(), keep ? 0 : 300);
}

// where the next digit goes, for numbers that start on the left
const pen = document.createElement('canvas').getContext('2d');
function caret(el) {
  const css = getComputedStyle(el);
  if (css.textAlign === 'right' || css.textAlign === 'end') return;
  pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  el.style.setProperty('--caret', `${Math.ceil(pen.measureText(el.value).width) + 2}px`);
}

function leave() {
  if (!field) return;
  field.classList.remove('is-typing', 'is-fresh');
  if (field.value.endsWith(',')) field.value = field.value.slice(0, -1);
  field = null;
}

export function startNumber(el) {
  if (!el._pad) { el.focus({ preventScroll: true }); return; }
  if (field === el) return;
  leave();
  field = el;
  el._fresh = Boolean(el.value);
  el.classList.add('is-typing');
  el.classList.toggle('is-fresh', el._fresh);
  caret(el);
  if (!el._inline) openPad(el);
  // the system keyboard goes
  if (isText(document.activeElement)) document.activeElement.blur();
}

export function stopNumber(keep) {
  leave();
  closePad(keep);
}

// a keyboard that is plugged in
document.addEventListener('keydown', (e) => {
  if (!field || e.defaultPrevented || e.metaKey || e.ctrlKey || isText(document.activeElement)) return;
  const k = e.key === 'Backspace' ? 'del' : e.key === '.' ? ',' : e.key;
  if (KEYS.includes(k)) { e.preventDefault(); enter(field, k); return; }
  if (e.key !== 'Enter') return;
  if (field.form) { e.preventDefault(); field.form.requestSubmit(); } else if (dock) { e.preventDefault(); stopNumber(); }
});

// A field for a number. With a finger it is filled by the keys above, with a
// mouse it is an ordinary field.
export function numberInput(props) {
  const el = document.createElement('input');
  el.type = 'text';
  el.autocomplete = 'off';
  el.inputMode = touch ? 'none' : 'decimal';
  el.readOnly = touch;
  for (const [k, v] of Object.entries(props)) k.includes('-') ? el.setAttribute(k, v) : (el[k] = v);
  el._pad = touch;
  if (touch) el.className = 'is-number';
  else el.addEventListener('focus', () => setTimeout(() => el.select(), 0));
  return el;
}

// A field for words. No suggestions from the address book, no corrections.
export function textInput(props) {
  const el = document.createElement('input');
  el.type = 'text';
  el.autocomplete = 'off';
  el.enterKeyHint = 'done';
  el.setAttribute('autocorrect', 'off');
  el.setAttribute('data-1p-ignore', '');
  el.setAttribute('data-lpignore', 'true');
  el.spellcheck = false;
  for (const [k, v] of Object.entries(props)) k.includes('-') ? el.setAttribute(k, v) : (el[k] = v);
  return el;
}
