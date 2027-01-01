// What a number looks like while it is typed: German comma, six digits
// before it and two after. `fresh` means the next key starts over.
export function typed(value, key, fresh = false) {
  const v = fresh ? '' : value.replace(/\./g, '');
  if (key === 'del') return v.slice(0, -1);
  if (key === ',') return v.includes(',') ? v : `${v || '0'},`;
  const [whole, part] = v.split(',');
  if (part === undefined ? whole.length >= 6 : part.length >= 2) return v;
  return v === '0' ? key : v + key;
}
