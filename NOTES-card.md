# NOTES — Card & material (js/card.js, css/card.css)

No new files and no index.html changes needed.

## API (unchanged, plus one addition)
- R.card.mount(el), R.card.update(celebrate), R.card.shine(): same as before.
- NEW: R.card.tier() -> {name, next, progress, key, count, need}
  e.g. {name:'Titan', next:'Obsidian', progress:.33, key:'titan', count:10, need:20}

## Status tiers
Measure: total perfect days ever. A perfect day is a day on which every habit that existed that day was ticked.
The days do not need to be in a row, so one missed day never takes status away.
- Graphit: 0+ (bead-blasted matte)
- Titan: 7+ (brushed titanium)
- Obsidian: 30+ (polished black, gloss, finer engraving)
The highest tier reached is stored in localStorage 'ritual.tier'. Reaching a new tier plays a one-time reveal
(sheen, laser-engraved tier name, R.buzz('success'), R.toast). The reveal waits while another toast is showing,
while a sheet is open, or while the card is not visible.

## Requests to other areas
- Heute: the card is now a real button. A tap flips it to the back (aria-pressed); dragging tilts it. Nothing should
  wrap #card-slot in another click handler.
- Heute: an optional one-time hint "Tipp auf die Karte" for discoverability would help. Not required.
- Verlauf/Einstellungen: may show the tier via R.card && R.card.tier && R.card.tier().
- Shell: the card's reveal reads the '#toast.in' class to avoid overlapping toasts. Please keep that class name.
