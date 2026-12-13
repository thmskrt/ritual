// The status ladder. Seven cards, from a plain matte guest card to the
// gold-engraved Presidential card at one year without a break.
//
// ink    – engraving colour on the card, also the accent of the whole UI
// rings  – how many guilloche rings the card's rosette carries
// finish – surface treatment of the card body

export const TIERS = [
  {
    id: 'guest', name: 'Guest', days: 0, label: 'Start',
    line: 'Jede Serie beginnt mit einem ersten Tag.',
    ink: '#8b8f95', base: ['#1d1e21', '#141517'], chip: 'graphite',
    rings: 0, finish: 'matte', frame: 0,
  },
  {
    id: 'reserve', name: 'Reserve', days: 7, label: '7 Tage',
    line: 'Eine Woche. Aus Absicht wird Gewohnheit.',
    ink: '#b7bbc1', base: ['#17181a', '#0e0f10'], chip: 'silver',
    rings: 1, finish: 'matte', frame: 0,
  },
  {
    id: 'suite', name: 'Suite', days: 14, label: '14 Tage',
    line: 'Zwei Wochen ohne eine einzige Ausnahme.',
    ink: '#cfd3d8', base: ['#1a1b1d', '#0d0e0f'], chip: 'silver',
    rings: 2, finish: 'brushed', frame: 0,
  },
  {
    id: 'penthouse', name: 'Penthouse', days: 30, label: '1 Monat',
    line: 'Ein Monat. Ab hier wird die Luft dünn.',
    ink: '#dde1e5', base: ['#2a2d31', '#111214'], chip: 'silver',
    rings: 3, finish: 'titanium', frame: 1,
  },
  {
    id: 'ambassador', name: 'Ambassador', days: 90, label: '3 Monate',
    line: 'Ein Quartal. Sie setzen jetzt den Standard.',
    ink: '#e6e4df', base: ['#151517', '#08080a'], chip: 'platinum',
    rings: 4, finish: 'brushed', frame: 1,
  },
  {
    id: 'sovereign', name: 'Sovereign', days: 180, label: '6 Monate',
    line: 'Ein halbes Jahr. Disziplin ist Ihr Normalzustand.',
    ink: '#d9c194', base: ['#141210', '#070606'], chip: 'gold',
    rings: 5, finish: 'brushed', frame: 2,
  },
  {
    id: 'presidential', name: 'Presidential', days: 365, label: '1 Jahr',
    line: 'Ein Jahr ohne Unterbrechung. Darüber gibt es nichts.',
    ink: '#d6ad5c', base: ['#121009', '#050504'], chip: 'gold',
    rings: 6, finish: 'lacquer', frame: 2,
  },
];

export const MAX_TIER = TIERS.length - 1;

export function tierIndex(days) {
  let idx = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (days >= TIERS[i].days) idx = i;
  }
  return idx;
}

// Where a streak stands between its current tier and the next one.
export function tierProgress(days) {
  const idx = tierIndex(days);
  if (idx === MAX_TIER) {
    return { idx, next: null, remaining: 0, ratio: 1 };
  }
  const from = TIERS[idx].days;
  const to = TIERS[idx + 1].days;
  return {
    idx,
    next: idx + 1,
    remaining: to - days,
    ratio: (days - from) / (to - from),
  };
}
