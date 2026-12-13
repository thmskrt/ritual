// The status ladder. Seven cards, each named for its material: from plain
// graphite through sapphire, tourmaline, platinum, ruby and emerald to onyx
// engraved in gold, at one year without a break.
//
// tone   – the colour of the card, named the way a jeweller would
// base   – the card body, a dark lacquer with a breath of that colour
// ink    – engraving colour on the card, also the accent of the whole UI
// rings  – how many guilloche rings the card's rosette carries
// finish – surface treatment of the card body
//
// The metals climb with the card: graphite, two cool silvers, titanium,
// rose gold, champagne gold and finally full gold on black.

export const TIERS = [
  {
    id: 'guest', name: 'Graphit', days: 0, label: 'Start',
    line: 'Jede Serie beginnt mit einem ersten Tag.',
    tone: 'Anthrazit, matt',
    ink: '#9a9ea6', base: ['#202124', '#131416'], chip: 'graphite',
    rings: 0, finish: 'matte', frame: 0,
  },
  {
    id: 'reserve', name: 'Saphir', days: 7, label: '7 Tage',
    line: 'Eine Woche. Aus Absicht wird Gewohnheit.',
    tone: 'Nachtblau, satiniert',
    ink: '#b8c5da', base: ['#1a2236', '#0a0d16'], chip: 'silver',
    rings: 1, finish: 'matte', frame: 0,
  },
  {
    id: 'suite', name: 'Turmalin', days: 14, label: '14 Tage',
    line: 'Zwei Wochen ohne eine einzige Ausnahme.',
    tone: 'Petrol, gebürstet',
    ink: '#a9d0cb', base: ['#11292c', '#071315'], chip: 'silver',
    rings: 2, finish: 'brushed', frame: 0,
  },
  {
    id: 'penthouse', name: 'Platin', days: 30, label: '1 Monat',
    line: 'Ein Monat. Ab hier wird die Luft dünn.',
    tone: 'Titangrau, gebürstet',
    ink: '#e4ded3', base: ['#302d29', '#131210'], chip: 'titanium',
    rings: 3, finish: 'titanium', frame: 1,
  },
  {
    id: 'ambassador', name: 'Rubin', days: 90, label: '3 Monate',
    line: 'Ein Quartal. Sie setzen jetzt den Standard.',
    tone: 'Bordeaux, gebürstet',
    ink: '#e8c0ad', base: ['#2e121a', '#12070a'], chip: 'rose',
    rings: 4, finish: 'brushed', frame: 1,
  },
  {
    id: 'sovereign', name: 'Smaragd', days: 180, label: '6 Monate',
    line: 'Ein halbes Jahr. Disziplin ist Ihr Normalzustand.',
    tone: 'Tiefgrün, gebürstet',
    ink: '#dcc68f', base: ['#10291f', '#05120d'], chip: 'gold',
    rings: 5, finish: 'brushed', frame: 2,
  },
  {
    id: 'presidential', name: 'Onyx', days: 365, label: '1 Jahr',
    line: 'Ein Jahr ohne Unterbrechung. Darüber gibt es nichts.',
    tone: 'Schwarz mit Gold, Lack',
    ink: '#d6ad5c', base: ['#16130c', '#050504'], chip: 'gold',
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
