# Ritual — architecture

Plain classic scripts (no bundler, no modules), loaded in this order by index.html:
core.js -> card.js -> today.js -> history.js -> settings.js -> boot.js. Each file is an IIFE that only talks to `window.R`.

## Ownership (one owner per file; never edit a file you do not own)
| Area | Files |
|---|---|
| Card & material | js/card.js, css/card.css |
| Heute (today) | js/today.js, css/today.css |
| Verlauf (insights) | js/history.js, css/history.css |
| Shell & system | index.html, js/core.js, js/boot.js, js/settings.js, css/base.css, css/settings.css |

You may add NEW files for your area (e.g. css/today-extra.css) but then write in NOTES-<area>.md exactly which
<link>/<script> tag must be added to index.html and where; the integrator adds it. Prefer keeping to your files.
If you need something from another area, do not edit their file: write the request in NOTES-<area>.md and
code defensively (feature-detect with `R.x && R.x()`).

## R API (core.js) — keep backward compatible
helpers: R.$ R.$$ R.esc R.pad R.K(date)->'YYYY-MM-DD' R.P(key)->Date R.add(date,n) R.today() R.monday(date) R.reduce R.WD R.uid()
icons: R.svg(paths,size,stroke) R.IC (habit icons) R.ICONS R.UI (ui icons: plus check flame today grid gear star back chev close)
data: R.state={habits,sel,tab,mode} habit={id,name,icon,order,created,done:{key:1}}
      R.sorted() R.find(id) R.createHabit(name,icon) R.removeHabit(id)->copy R.restoreHabit(copy)
      R.toggle(id,key?)->{h,k,on,all,streak} (emits 'toggle') R.persist(h) R.unpersist(id) R.saveLocal() R.clean(h)
      R.loadDemo() R.PRESETS R.MILES
stats: R.stats.{active(k),streak(h),best(h),total(h),dayFrac(k),perfect(),weekPct(),rate(h,days=30),since()}
events: R.on(name,fn) R.emit(name,data). Events: 'change' (habits list changed; boot re-renders current view),
        'toggle' (today.js reacts with haptics/animation/toasts), 'sheetclosed'
ui: R.buzz(kind) R.openSheet(html, after(bodyEl)) R.closeSheet() R.sheetOpen() R.toast(title,sub,icon,undoFn)
nav: R.views[tab]={render} R.go(tab) R.render() R.TABS
card: R.card.mount(el) R.card.update(celebrate) R.card.shine()
today: R.habitSheet(habitOrNull)

Data persistence: localStorage key 'ritual.v1' plus per-user claude db sync (boot.js). Never change the habit shape
in a breaking way; adding optional fields is fine if R.clean (core) is told via NOTES.

## Testing
Open file:///home/user/habit-tracker/index.html in Playwright (pre-installed: require('playwright'), chromium.launch()).
Use devices['iPhone 14 Pro'] (and also a 360px wide context). Check zero console errors / page errors.
Look at your screenshots. Put scratch files in your own folder under /tmp/claude-0/s/544298112717/scratchpad/<area>/.
