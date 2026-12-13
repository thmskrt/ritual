// Calendar days are stored as "YYYY-MM-DD" keys in the user's local time.
// All arithmetic on keys runs in UTC so daylight-saving shifts can never
// add or swallow a day.

const DAY_MS = 86_400_000;

const pad = (n) => String(n).padStart(2, '0');

export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toUTC(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(key, n) {
  return fromUTC(toUTC(key) + n * DAY_MS);
}

export function daysBetween(fromKey, toKey) {
  return Math.round((toUTC(toKey) - toUTC(fromKey)) / DAY_MS);
}

// 0 = Monday … 6 = Sunday
export function weekdayIndex(key) {
  return (new Date(toUTC(key)).getUTCDay() + 6) % 7;
}

export function isValidKey(key) {
  return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && fromUTC(toUTC(key)) === key;
}

const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

export function formatLong(key) {
  const [y, m, d] = key.split('-').map(Number);
  return `${WEEKDAYS[weekdayIndex(key)]}, ${d}. ${MONTHS[m - 1]}`;
}

const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

// "Fr., 13. Dez", for tight places
export function formatCompact(key) {
  const [, m, d] = key.split('-').map(Number);
  return `${WEEKDAYS_SHORT[weekdayIndex(key)]}., ${d}. ${MONTHS_SHORT[m - 1]}`;
}

export function formatShort(key) {
  const [y, m, d] = key.split('-').map(Number);
  return `${d}. ${MONTHS_SHORT[m - 1]} ${y}`;
}

export function monthName(key) {
  return MONTHS[Number(key.slice(5, 7)) - 1];
}

export function monthShort(key) {
  return MONTHS_SHORT[Number(key.slice(5, 7)) - 1];
}

export function memberSince(key) {
  const [y, m] = key.split('-');
  return `${m}·${y.slice(2)}`;
}

export function hoursUntilMidnight(now = new Date()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(0, Math.ceil((midnight - now) / 3_600_000));
}

export function msUntilMidnight(now = new Date()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight - now;
}
