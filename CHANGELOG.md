# Changelog

## M2: sound pads, Pill and Deck (2026-12-02)

- The console at `/app/`: Deck sounds board and Pill, wordmark menu, pad editor and settings.
- Audio engine: buses and live gate, four play modes, draining pads, three banks, Stop all, bleep tone, output pickers.
- Fifteen factory sounds synthesised at startup; your own sounds stored in IndexedDB.
- Float in a Document Picture-in-Picture window (popup fallback), keyboard map, contexts and finishes saved.
- Installable app that works offline; the landing hero Pill plays and its finish rows set the default.

## M1: landing page (2026-12-02)

- Shared console parts (keys, pads, bleep key, knob, meter, switches, phrase keys) and display-only Pill, Deck, Desk and meeting views.
- The landing page in static HTML with the exhibits mounted as islands, plus the privacy and sound credits pages.
- Responsive rules: smaller exhibits swap in before text drops below 9 px; nothing scrolls sideways at 390.
- Open Graph image, favicon and a screenshot check that fails on overlapping text.

## M0: repo, scaffold, deploy pipeline (2026-12-02)

- Vite, TypeScript (strict) and Preact scaffold with a multi-page build, `BASE_PATH` and the `%BRAND_NAME%` placeholder.
- Self-hosted fonts: Sofia Sans in three widths, Noto Sans Arabic (variable width) and Noto Sans SC.
- Placeholder page, GitHub Pages workflow, screenshot script and phrase pack checks.
