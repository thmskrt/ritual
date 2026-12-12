# Shell & system notes

All existing R API names/signatures/events still work. Additions:

- `R.prefs.get(key?)` / `R.prefs.set(key,value)`: persisted in localStorage `ritual.prefs` (safe if storage throws). Keys: `haptics` (bool, default true), `since` ('YYYY-MM-DD', first open in this browser). `set` emits `'prefs'` {key,value}. `R.buzz` is silent when haptics are off.
- `R.num(n)`: German number formatting ("1.284").
- `R.sheetEl()`: #sb while a sheet is open, else null. `R.sheetOpen()` now turns false as soon as closing starts.
- `R.closeSheet(velocity?)`: optional px/s fling velocity (event objects are ignored).
- `R.toastHide()`: dismiss the banner.
- `R.UI` new icons: haptic copy paste layers trash info lock device. `R.UIF`: filled variants (today grid gear) for the active tab.
- Events: `'tab'` (tab key, after switching), `'tabreselect'` (active tab tapped again; shell already scrolls the view and nested scrollers to top, so a view can pop its own sub-page), `'mode'` ('sync'|'local').
- Sheet: add `data-nodrag` to an element inside a sheet to keep touch drags on it from dragging the sheet.
- Views are now `<section role="tabpanel">` inside `<main class="stage">`. Inactive views still use the `hidden` attribute. Scroll offsets of a view and its nested scrollers are restored when you switch back.
- base.css adds tokens (--font --mono --t-large --t-title --t-row --t-body --t-sub --t-foot --r-s/m/l --hair --col), `.switch`, `.vh`, `.num`. All old class names are kept.
- A 'change' event while a sheet is open re-renders when the sheet closes (`sheetclosed`).

## Unfinished
- Launch moment (etched RITUAL wordmark + light sweep, css/base.css "launch moment") is built but switched off (`RITUAL_LAUNCH=false` in index.html). With it on, Chromium's first paint slipped from ~40ms to ~1s, because CSS animations did not start until then. Root cause not yet found. Do not enable it until it is fixed.
