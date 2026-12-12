# Heute (today): notes for other areas

No new files and no index.html changes. Everything lives in js/today.js and css/today.css.
No change to the habit shape. Reorder only writes `h.order` and calls `R.persist(h)`.

## What today.css overrides on the shell (on purpose, scoped to #v-today)
- `#v-today{padding-top:0;padding-left/right:var(--tx)}` with `--tx:max(20px,var(--sal),var(--sar))`. The sticky
  compact nav bar (`.t-nav`) needs `padding-top:0`, because it handles `--sat` itself.
  Shell: if you change `.view` padding, the today view keeps its own.
- The global `.ico` tile rule is still defined in today.css because Verlauf uses `.ico` too. Please keep it there,
  or move it to base.css.
- `@property --rp` (ring progress in the week pager) is registered here.

## Uses from other areas (all feature-detected)
- `R.card.mount/update(celebrate)`: unchanged. `update(true)` is called when a day becomes complete.
- Sheet: `R.openSheet/closeSheet`. The primary button sits in a sticky footer (`.hx-foot`) with
  `background:var(--sheet)`. It assumes `.sheet` is the scroll container and has 20px side padding.
- `R.toast` for day complete (check icon) and for milestones (flame icon). `R.buzz` levels: on, success, tap, warn.

## Requests
- Card: on first render after `R.loadDemo()`, the big percentage sometimes showed only "%" for a moment
  (the number was still counting up). Please check that the numeral is never empty.
- Shell (optional): `R.UI.undo` icon. today.js currently has its own path for the swipe-undo plate.
- Shell (optional): Chrome makes `#v-today` a tab stop of its own, because it is a scroll container.
  `tabindex="-1"` on the views would remove that extra stop.
