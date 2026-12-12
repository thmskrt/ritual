# Verlauf (hist): notes for other areas

No new files. Everything is in js/history.js and css/history.css. No changes to index.html are needed.

## How the tab is built (for the shell owner)
- `#v-hist` gets class `vl`. history.css sets `#v-hist.vl{display:grid;overflow:hidden;padding:0}`. The view itself does
  not scroll. It holds two stacked pages in one grid cell: the list page `#vl-l` and the detail page `#vl-d`.
  Each one scrolls on its own. The only thing it needs from the shell is a definite height for `#v-hist`
  (the current `.stage` layout already provides one). Please keep it that way, and do not add `position:absolute`
  rules that depend on `#v-hist` being a scroller.
- As a result, `R.go('hist')` when the tab is already active (scroll to top) and the shell's per-tab scrollTop memory
  do nothing for this tab. history.js adds its own click listener on `#tabs`. It is registered before boot's and
  only reacts when the Verlauf tab is tapped while already active: it pops the detail screen if one is open,
  otherwise it scrolls the list to the top. List and detail scroll positions persist on their own.
- The Escape key pops the detail screen (only when no sheet is open).

## Uses from other areas (all feature-detected)
- `R.habitSheet(h)` (today.js): the "Bearbeiten" button in habit detail, and `R.habitSheet(null)` for the empty-state
  button ("Gewohnheit anlegen"). If it is missing, the button goes to Heute instead. Both work today:
  after Sichern/Löschen, today.js calls `R.render()`. The detail screen re-renders in place, or animates back
  to the list if the habit was deleted.
- `R.toggle(id,key)`: called from the year heatmap in detail. The 'toggle' event is patched in place while
  the Verlauf tab is active (cell, streak numeral, stats, weekday bars, list behind). today.js ignores toggles when
  its tab is not active, which is correct.
- Calendar day tap: `R.state.sel=key; R.go('today')`.

## Requests (optional)
- core: `R.toggle` accepts days before `h.created`, but `S.active`/`S.rate` then ignore them. The detail heatmap
  therefore disables days before creation. If backfilling before the creation date should be possible, core
  could move `h.created` back when such a day is toggled on. If that ships, history.js needs no change beyond
  removing the `live()` check in `yearHTML`.
