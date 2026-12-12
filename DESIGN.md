# Ritual — design brief (read fully before touching anything)

## The bar
The owner wants the quality of a black, metal, invitation-only charge card in every corner of the app:
the feeling of holding a heavy titanium card. Nothing loud, nothing cheap, nothing that a top-tier
native iOS app (Apple Wallet, Apple Fitness, Things 3, Linear, Revolut Metal, Arc) would not ship.
"Dopamine" comes from precision and response, not from decoration: crisp feedback on every touch,
satisfying completion, numbers that move, light that catches metal. Never confetti, never emoji,
never bouncing mascots, never neon glow.

Do NOT copy any real brand: no American Express name, no centurion head, no logo, no real card layout.
The app's own name is "Ritual". Language: German, informal "du", short and calm. No slogans, no exclamation marks
except where a human would really say it.

## Materials (the signature)
- Ground: true black #000 (OLED). Surfaces step up in tiny increments: #0d0d0f, #161619, #1f1f23. Hairlines #222226.
- Metal: dark titanium / graphite, brushed horizontally, with fine guilloché engraving (security-print line work),
  laser-etched (not printed) labels, embossed numerals. Light comes from top-left. Highlights are thin (1px insets), never glows.
- Platinum #dcd9d1 is the primary "ink of value": selected states, filled history cells, primary buttons (black text).
- Green #3fdc8a is semantic ONLY: "done". Never decorative. Red #ff5b50 only for destructive.
- No other hues. No gradients except physical metal/light simulation.

## Type
- Instrument Sans (UI) — 700 for large titles (34px, -0.02em), 600 for row titles (17px), 400/500 body.
- Geist Mono only for card-etched data and backup text.
- Uppercase only for etched card labels, always letter-spaced (>= .14em). Never as section eyebrows.
- Tabular numerals everywhere numbers change. Nothing under 12px.

## Motion & haptics
- Easing: --ease cubic-bezier(.2,.8,.2,1); --spring cubic-bezier(.34,1.56,.64,1). Durations 150–450ms; only the card sheen may run ~1.4s.
- Every touch responds within one frame: :active scale (0.92–0.98) or dim. Press-and-release, like physical buttons.
- R.buzz(kind): 'tap' selection, 'on' completion, 'success' day complete/milestone, 'warn' destructive.
- Respect prefers-reduced-motion (global rule in base.css already kills animation; keep state changes readable without motion).
- Motion must explain state (where did it come from, where did it go). No scroll-triggered fade-ins, no hover grow on lists.

## Banned (AI-slop list, researched)
Indigo/violet/purple, purple-blue gradients, glassmorphism/backdrop blur panels, neon glows, emoji anywhere,
Inter/Roboto/Arial, cards-for-everything (group with hairlines and space instead; the metal card is the one object),
decorative left accent stripes, centered generic hero text, "✨ New" pill badges, gradient text on headings
(the card's embossed metal numerals are the single exception), identical 3-up icon-card grids, stock 3D blobs,
fake testimonials, lorem ipsum, filler copy, generic spinner loaders, everything fading in on scroll,
every container having the same radius+shadow, multiple competing accent colours.

## Platform feel (mobile web inside an app frame)
- Safe areas via env(safe-area-inset-*). 100dvh shell. No page-level rubber banding; views scroll inside.
- Touch targets >= 44px, inputs >= 16px font (prevents iOS zoom), user-select none on chrome.
- Must work in a sandboxed iframe: no alert/confirm/prompt, no service workers, no downloads, no window.open,
  no external fetch. Fonts only from Google Fonts. Scripts inline or own files.
- Test width 360px through 520px. Dark only (color-scheme: dark).
- Escape any user text (habit names) with R.esc before it goes into HTML.
