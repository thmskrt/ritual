// ── Ritual symbols ────────────────────────────────────────────────────────
// One line drawing per kind of habit, on a 24 grid with round ends, drawn in
// the colour of the text around it. A ritual without a chosen symbol gets
// one guessed from its name.

const P = (d) => `<path d="${d}"/>`;
const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const SLASH = P('M4 4l16 16');

export const ICONS = {
  ring: { label: 'Allgemein', svg: C(12, 12, 8) + P('M8.6 12.3l2.3 2.3 4.6-4.8') },
  drop: { label: 'Wasser', svg: P('M12 3.5c3.2 4 5.5 7.2 5.5 10.2a5.5 5.5 0 0 1-11 0c0-3 2.3-6.2 5.5-10.2z') + P('M9.2 14.2a2.8 2.8 0 0 0 2.3 2.6') },
  glass: { label: 'Trinken', svg: P('M6.5 4h11l-1.4 15.2a1.5 1.5 0 0 1-1.5 1.3H9.4a1.5 1.5 0 0 1-1.5-1.3z') + P('M7.2 10.5h9.6') },
  coffee: { label: 'Kaffee, Tee', svg: P('M5 9.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z') + P('M16 11h1.3a2.3 2.3 0 0 1 0 4.6H16') + P('M9 3.5c-.8 1 .8 2 0 3M12.5 3.5c-.8 1 .8 2 0 3') },
  book: { label: 'Lesen', svg: P('M4 5.5c2.7-.9 5.4-.6 8 1v13c-2.6-1.6-5.3-1.9-8-1z') + P('M20 5.5c-2.7-.9-5.4-.6-8 1v13c2.6-1.6 5.3-1.9 8-1z') },
  pen: { label: 'Schreiben', svg: P('M5 19l1-4.3L15.6 5.1a2 2 0 0 1 2.9 2.9L8.9 17.6z') + P('M13.8 7l3.2 3.2') + P('M13 19.5h6') },
  bulb: { label: 'Lernen', svg: P('M9.5 17.5h5M10.5 20.5h3') + P('M12 3.5a5.8 5.8 0 0 0-3.4 10.5c.6.5.9 1.1.9 1.9v.1h5v-.1c0-.8.3-1.4.9-1.9A5.8 5.8 0 0 0 12 3.5z') },
  speech: { label: 'Sprache', svg: P('M4 7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7v6.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.8V16A1.6 1.6 0 0 1 4 14.4z') + P('M8 9h8M8 12h5') },
  music: { label: 'Musik', svg: P('M9 17.5V6l10-2.2v11.7') + C(6.5, 17.5, 2.5) + C(16.5, 15.5, 2.5) },
  dumbbell: { label: 'Kraft', svg: P('M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12') },
  shoe: { label: 'Laufen', svg: P('M3.5 8l1.6 1.4c1.2.8 2.6.8 3.6 0l.6-2.4h3l2.3 3.8 4.3 1.1c1.3.3 2.1 1.1 2.1 2.3a2.3 2.3 0 0 1-2.3 2.3H3.5z') + P('M3.5 19.5h17') },
  steps: { label: 'Schritte', svg: '<ellipse cx="8.5" cy="8.3" rx="2.5" ry="3.9"/><ellipse cx="15.5" cy="13.3" rx="2.5" ry="3.9"/>' + P('M7.3 15.2h2.4M14.3 20.2h2.4') },
  bike: { label: 'Rad', svg: C(6, 16, 3.5) + C(18, 16, 3.5) + P('M6 16l3.6-6.5h5.6L18 16M9.6 9.5 13 16H6M13.5 6.5h2.4l-.7 3') },
  swim: { label: 'Schwimmen', svg: P('M3 16.5c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0M3 20c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0') + C(16.5, 7.5, 1.9) + P('M5.5 13l4.2-4.4 3.8 3.2') },
  stretch: { label: 'Yoga', svg: C(12, 4.8, 1.8) + P('M12 8v6M12 14l-3.2 6.5M12 14l3.2 6.5M5.5 7l6.5 3 6.5-3') },
  lotus: { label: 'Meditation', svg: P('M12 19c-2-2-3-4.4-3-7 0-2.4 1.1-4.6 3-6.5 1.9 1.9 3 4.1 3 6.5 0 2.6-1 5-3 7z') + P('M12 19c-4 0-7.5-2-8.5-5.2 3 .2 5.4 1.2 7 3M12 19c4 0 7.5-2 8.5-5.2-3 .2-5.4 1.2-7 3') },
  heart: { label: 'Herz', svg: P('M12 19.5s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.3c0 5.5-7.5 10-7.5 10z') },
  moon: { label: 'Schlaf', svg: P('M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z') },
  sunrise: { label: 'Früh auf', svg: P('M3 17.5h18M7 17.5a5 5 0 0 1 10 0M12 5.5v3M5.4 10l1.9 1.5M18.6 10l-1.9 1.5M8.5 20.5h7') },
  snowflake: { label: 'Kälte', svg: P('M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 7l2.4-2.4M9.6 19.4 12 17l2.4 2.4') },
  apple: { label: 'Obst', svg: P('M12 7.8c-1.5-1.2-4.5-1.3-5.9.8-1.6 2.6-.4 7.6 2.2 10.1 1.3 1.3 2.5 1 3.7.4 1.2.6 2.4.9 3.7-.4 2.6-2.5 3.8-7.5 2.2-10.1-1.4-2.1-4.4-2-5.9-.8z') + P('M12 7.8c0-2 .8-3.3 2.4-4') },
  leaf: { label: 'Gemüse', svg: P('M5 19c0-8 5-13 14-14 0 9-5 14-13.5 14z') + P('M5 19l8-8') },
  pill: { label: 'Vitamine', svg: P('M10.4 20.1a4.4 4.4 0 0 1-6.3-6.3l6-6a4.4 4.4 0 0 1 6.3 6.3z') + P('M7.2 10.9l5.9 5.9') },
  tooth: { label: 'Zähne', svg: P('M7.5 4C5.3 4 4 5.8 4 8c0 2.2 1 3.4 1.6 5.6L7 19.5c.3 1 1.7 1 2 0l1.2-4c.4-1.2 3.2-1.2 3.6 0l1.2 4c.3 1 1.7 1 2 0l1.4-5.9C19 11.4 20 10.2 20 8c0-2.2-1.3-4-3.5-4-1.8 0-2.6 1-4.5 1S9.3 4 7.5 4z') },
  sprout: { label: 'Pflanzen', svg: P('M12 20v-8M12 12c0-3.5-2.5-6-6.5-6 0 3.5 2.5 6 6.5 6zM12 14.5c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6zM7.5 20h9') },
  sparkle: { label: 'Ordnung', svg: P('M11 3.5l1.7 5L17.5 10l-4.8 1.5-1.7 5-1.7-5L4.5 10l4.8-1.5z') + P('M18 14.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z') },
  coin: { label: 'Sparen', svg: C(12, 12, 8) + P('M14.4 9.4c-.5-.8-1.4-1.2-2.4-1.2-1.4 0-2.4.7-2.4 1.8s1 1.5 2.4 1.9 2.4.8 2.4 2-1 1.9-2.4 1.9c-1 0-1.9-.4-2.4-1.2M12 6.8v1.4M12 15.8v1.4') },
  people: { label: 'Menschen', svg: C(9, 8, 3) + P('M3.5 19a5.5 5.5 0 0 1 11 0') + C(17, 9, 2.4) + P('M15.8 13.6a4.3 4.3 0 0 1 4.7 4.9') },
  target: { label: 'Ziel', svg: C(12, 12, 8.5) + C(12, 12, 4.8) + C(12, 12, 1.2) },
  palette: { label: 'Kreativ', svg: P('M12 3.5a8.5 8.5 0 0 0 0 17c1.3 0 1.9-.9 1.6-1.9l-.3-.9c-.4-1.2.5-2.2 1.7-2.2h1.8a3.7 3.7 0 0 0 3.7-3.8c0-4.6-3.8-8.2-8.5-8.2z') + C(7.8, 11.5, 1) + C(10, 7.6, 1) + C(14.5, 7.6, 1) },
  sun: { label: 'Draußen', svg: C(12, 12, 3.8) + P('M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4') },
  clock: { label: 'Zeit', svg: C(12, 12, 8.5) + P('M12 7.5V12l3 2') },
  phone: { label: 'Handy aus', svg: '<rect x="7" y="3" width="10" height="18" rx="2.2"/>' + P('M11 17.8h2') + SLASH },
  noalcohol: { label: 'Kein Alkohol', svg: P('M8 3.5h8c.4 3.6-.6 6.6-4 7.5-3.4-.9-4.4-3.9-4-7.5zM12 11v8M8.5 19.5h7') + SLASH },
  nosugar: { label: 'Kein Zucker', svg: '<ellipse cx="12" cy="12" rx="4" ry="3.2"/>' + P('M8 12 4.5 9v6zM16 12l3.5-3v6z') + SLASH },
  nosmoke: { label: 'Rauchfrei', svg: P('M3 13.5h13v3.5H3zM18.5 13.5V17M21 13.5V17M18.3 10.5c0-1.4 1.6-1.4 1.6-2.9S18.3 6.2 18.3 4.7') + SLASH },
};

export const ICON_IDS = Object.keys(ICONS);

// first match wins, so the more specific words come first
const GUESS = [
  [/alkohol|bier|wein/, 'noalcohol'],
  [/zucker|süß|suess/, 'nosugar'],
  [/rauch|zigar|nikotin/, 'nosmoke'],
  [/handy|bildschirm|social|screen|instagram|tiktok/, 'phone'],
  [/wasser|trink/, 'drop'],
  [/kaffee|tee\b/, 'coffee'],
  [/lese|lesen|buch|seiten/, 'book'],
  [/journal|tagebuch|schreib/, 'pen'],
  [/sprach|vokab|englisch|spanisch|französisch|italienisch/, 'speech'],
  [/lern|studi|kurs/, 'bulb'],
  [/musik|gitarre|klavier|piano|singen/, 'music'],
  [/medit|atem|achtsam/, 'lotus'],
  [/yoga|dehn|stretch|mobil/, 'stretch'],
  [/lauf|jogg|run/, 'shoe'],
  [/schritt|spazier|gehen|wander/, 'steps'],
  [/rad\b|fahrrad|bike|radfahr/, 'bike'],
  [/schwimm/, 'swim'],
  [/training|gym|kraft|liegestütz|klimmz|sport|workout|fitness/, 'dumbbell'],
  [/schlaf|bett/, 'moon'],
  [/früh|aufsteh|wecker/, 'sunrise'],
  [/kalt|dusch|eisbad/, 'snowflake'],
  [/obst|apfel|frucht/, 'apple'],
  [/gemüse|salat|vegan|vegetar|gesund/, 'leaf'],
  [/vitamin|tablett|medik|supplement|kreatin/, 'pill'],
  [/zahn|zähne|zahnseide/, 'tooth'],
  [/pflanz|gieß|garten/, 'sprout'],
  [/putz|aufräum|ordnung|haushalt/, 'sparkle'],
  [/spar|geld|budget|finanz/, 'coin'],
  [/familie|freund|anruf|eltern/, 'people'],
  [/dank|herz|cardio|liebe/, 'heart'],
  [/malen|zeichn|kreativ|kunst/, 'palette'],
  [/draußen|sonne|licht|natur/, 'sun'],
];

export function guessIcon(name = '') {
  const n = name.toLowerCase();
  return GUESS.find(([re]) => re.test(n))?.[1] ?? 'ring';
}

export function iconSVG(id) {
  const icon = ICONS[id] ?? ICONS.ring;
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${icon.svg}</svg>`;
}

// the symbol a ritual shows: its own, or one read from its name
export const habitIcon = (h) => (ICONS[h.icon] ? h.icon : guessIcon(h.name));
