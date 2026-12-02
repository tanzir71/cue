# Design system

All values come from the Figma file (Components page). Tokens live in `tokens.css`. Exact node IDs are in `figma-nodes.md`, and the picture of every control is `reference/controls.png`.

## Principles

1. **One console, three sizes.** Pill, Deck and Desk use the same controls at the same sizes. Only the layout changes.
2. **Red means live.** `--live-base` appears only on the "Live to call" segment, its lamp, and the wordmark lamp. Recording, errors and the bleep key are never red.
3. **Engaged is ink.** A key that is on, a pad that is playing and a voice that is held all turn `--key-active` with `--key-on-active` text.
4. **Tap latches, hold is momentary.** This applies to the bleep key, voices and hold-mode pads.
5. **Words, not icons.** Every control has a text label. The only glyphs are the four pad-mode marks.
6. **No italics. No shadows, gradients, glows or outlines on containers.** Surfaces are separated by colour alone: chassis, well and key.
7. **Restraint.** Overusing any element makes it cheap. Use a component the way the design does, and don't add new ones without a reason.

## Colour roles

| Token | Role |
|---|---|
| `--chassis-base` | Console body |
| `--chassis-well` | Recess behind segmented controls, the empty pad, the meter track |
| `--chassis-ink` / `--chassis-ink-soft` | Text and meter fill on the chassis / quieter labels and hints |
| `--key-base` | Raised keys, pads, inputs, selected segments |
| `--key-ink` / `--key-ink-soft` | Text on keys / shortcuts, romanisation, secondary text |
| `--key-active` / `--key-on-active` | Engaged state and its text |
| `--live-base` / `--live-ink` | Live to call (only) |
| `--page-*` | Landing page and the meeting mock; doesn't change with the finish |

Finishes: `data-finish="cobalt|graphite|putty"` on the console root. Cobalt is the default. The landing page always shows Cobalt except in the Finishes section.

## Type

| Style | Font | Weight | Size / line height | Tracking | Used for |
|---|---|---|---|---|---|
| Display/XL | Sofia Sans Condensed | 800 | 96 / 92% | -0.5% | Hero, closing headline |
| Display/L | Sofia Sans Condensed | 800 | 60 / 96% | -0.5% | Landing section headings |
| Display/M | Sofia Sans Condensed | 700 | 40 / 100% | 0 | Landing sub-headings |
| Display/S | Sofia Sans Condensed | 700 | 34 / 104% | 0 | "#@!" on the bleep key |
| Display/XS | Sofia Sans Condensed | 700 | 26 / 108% | 0 | Row titles in "Where it works" |
| Body/L | Sofia Sans | 400 | 20 / 145% | 0 | Landing leads |
| Body/M, Body/M Strong | Sofia Sans | 400, 600 | 16 / 150% | 0 | Landing body, notes, buttons |
| Body/S | Sofia Sans | 400 | 14 / 145% | 0 | Small notes |
| UI/Readout | Sofia Sans Semi Condensed | 600 | 22 / 100% | 0 | Recording timer, sheet titles |
| UI/Key | Sofia Sans Semi Condensed | 600 | 15 / 112% | 0 | Key and pad labels, phrase meanings |
| UI/Label | Sofia Sans Semi Condensed | 500 | 13 / 120% | 1% | Section labels, hints, segments, romanisation |
| UI/Small | Sofia Sans Semi Condensed | 500 | 11 / 120% | 2% | Shortcuts, mini-pad labels |
| Phrase/Arabic | Noto Sans Arabic, Semi Condensed | 600 | 22 / 130% | 0 | Arabic phrase text |
| Phrase/Han | Noto Sans SC | 500 | 20 / 130% | 0 | Chinese phrase text |
| Phrase/Latin | Sofia Sans Semi Condensed | 600 | 21 / 120% | 0 | French and Spanish phrase text |
| UI/Label Arabic | Noto Sans Arabic, Semi Condensed | 500 | 14 / 120% | 0 | "العربية" in the language switch |
| UI/Label Han | Noto Sans SC | 400 | 13 / 120% | 0 | "中文" in the language switch |

Recording timers and any changing numbers use `font-variant-numeric: tabular-nums`. Put `lang` and `dir` on every element that holds phrase text (`lang="ar" dir="rtl"`, `lang="zh-Hans"`, `lang="fr"`, `lang="es"`).

### Fonts

Self-hosted, SIL Open Font License: Sofia Sans in three widths (regular, Semi Condensed, Condensed), Noto Sans Arabic (variable, with `font-stretch: 87.5%` when the width axis is available), Noto Sans SC (split by unicode range). Use `font-display: swap`. Preload the two Latin faces used above the fold: Sofia Sans Condensed 800 and Sofia Sans 400.

## Spacing and radius

Spacing steps: 4, 8, 12, 14, 16, 24, 32, 48, 64, 96, 128. Radius: key-small 10 (keys, inputs), key 14 (pads, phrase keys, bleep key, buttons), segment 8, well 12, pill 22 (Pill body), chassis 28 (Deck, Desk, sheets, landing board panel).

## Components

Sizes are design sizes in CSS pixels.

**Wordmark.** "Cue" in Sofia Sans Condensed 800, 30/100%, tracking -1%. To its right (3 px gap) sits a 9 px lamp, sitting 6 px above the bottom of the text box.
- Chassis off: text `--chassis-ink`, lamp `--chassis-well`.
- Chassis live: lamp `--live-base` with a 2 px `--chassis-ink` ring outside it.
- Paper: text `--page-ink`, lamp `--live-base`.

**Key.** Height 40, padding 0 14, radius 10, UI/Key label centred.
- Off: `--key-base` with `--key-ink`.
- On: `--key-active` with `--key-on-active`.
- Disabled: 40% opacity.
- Pressed: scale 0.98 for 80 ms. Never use shadows.

**Segmented control.** A well (`--chassis-well`, padding 4, radius 12) of segments (height 32, padding 0 12, radius 8, UI/Label).
- Selected: `--key-base` with `--key-ink`.
- Unselected: transparent with `--chassis-ink-soft`.
- Segments share the width equally where the design fills a row (Context, Category, and the Language switch in the Deck). Elsewhere they hug their labels (Board, Banks, Size).
- Use `role="radiogroup"`, with arrow keys to move between segments.

**Live switch.** A segmented control with "Me only" and "Live to call". The second segment has an 8 px lamp, 7 px before its label.
- Me only: first segment selected; the lamp is `--chassis-ink-soft`.
- Live: second segment `--live-base` with `--live-ink` text and a `--live-ink` lamp.

**Pad.** 80 × 80 in the Deck; fills its cell in the Desk. Radius 14, padding 10, contents clipped. Top row: mode glyph on the left, shortcut on the right (UI/Small, `--key-ink-soft`). Label at the bottom (UI/Key).
- Idle: `--key-base`.
- Playing: a `--key-active` fill rises from the bottom and its height is the fraction of the sound still to play, so it drains as the sound plays. Text over the fill is `--key-on-active`. Render two copies of the label and clip the light copy to the fill, so contrast stays right as the edge passes through the text.
- Looping: fully `--key-active`; glyph and shortcut at 60% `--key-on-active`.
- Empty: `--chassis-well` with "Add sound" in `--chassis-ink-soft`; shortcut only, no glyph.
- Glyphs, 12 × 12 box: one-shot, an 8 px dot; loop, a 10 px ring (inner radius 56%); hold, a 12 × 4 bar with radius 2; toggle, an 8 px square with radius 2.

**Mini pad.** 52 × 52, radius 14, UI/Small label centred. Idle `--key-base`; Playing `--key-active`. It has no drain at this size.

**Meter.** 8 px high, radius 4, `--chassis-well` track, `--chassis-ink` level. Peak-hold isn't designed. When input clips (above -1 dBFS for 200 ms) the mic title row shows the label "Too loud" (UI/Label, `--chassis-ink`) for 2 s. Never use colour for this.

**Knob.** A 72 px dial with a UI/Label 8 px below it.
- Track: a 270° arc starting bottom-left, with a stroke about 5 px wide (inner radius 86%), in `--chassis-well`.
- Value arc in `--chassis-ink`.
- Cap: 52 px in `--key-base`, with a 6 px `--key-ink` pointer dot 19 px from the centre.
- Readout: UI/Key, centred, 0 to 100.
- Input: drag vertically (1 px = 0.5), mouse wheel, arrow keys (±1, Shift ±10), double-click resets. Use `role="slider"`.

**Bleep key.** 168 × 80 (88 in the Deck bottom row; fills its cell in the Desk). Radius 14, padding 10 12 4 12. Top row: hint (UI/Small) on the left, "Space" on the right. "#@!" in Display/S.
- Idle: `--key-base`, hint "Hold to bleep".
- Held: `--key-active`, hint "Bleeping".

**Button (landing).** Height 56 (44 in the nav), padding 0 24, radius 14, Body/M Strong.
- Primary: `--page-accent` with `--page-on-accent`.
- Secondary: `--page-paper-raised` with `--page-ink`.
- On the cobalt closing band, both buttons are Secondary.

**Phrase key.** 168 × 104 in the Deck; 104 high on the landing page (112 in the "When pigs fly" row); fills its cell in the Desk. Radius 14, padding 10 12 11 12. The top block holds the native text and shortcut in a row (gap 8), with "say it" (UI/Label) one pixel below. The meaning (UI/Key) sits at the bottom.
- Arabic: shortcut on the left, native text and romanisation right-aligned (`dir="rtl"` on the native text), meaning left-aligned.
- Latin and Chinese: native text left, shortcut right, everything left-aligned.
- **Text sizing is per page.** All eight keys on a page share one native size, which keeps the page calm. Start at the style size (Arabic 22, Latin 21, Han 20) and step down 1 px at a time until every key's native text fits on one line. If nothing fits by the minimum (Arabic 17, Latin 16, Han 16), use the minimum and let native text wrap to two lines, with an ellipsis after the second. Measure in JS after the fonts load; recompute on language, category and resize changes.
- "Say it" and the meaning are always one line with an ellipsis. The tooltip has the full text.
- Idle: `--key-base`.
- Playing: `--key-active`, text `--key-on-active`, "say it" and shortcut at 62%, and a 3 px progress bar 12 px from the left and 2 px from the bottom whose width is the fraction still to play.
- Meanings off hides the meaning line; Say it off hides the romanisation line. The key keeps its height.

**Language switch.** A segmented control that fills the row, with five segments: "العربية" (UI/Label Arabic), "Français", "Español" (UI/Label), "中文" (UI/Label Han) and "Bahasa" (UI/Label, the Malay and Indonesian pack). Segments use padding 0 4 so five fit: 67 px each in the Deck (344), 58 px in the Desk (300). The longest label, "Français", is about 46 px.

**Name tag.** `--page-paper-raised`, radius 10, padding 8 14 9 14. Name in UI/Key `--page-ink`, role in UI/Small `--page-ink-soft`, with a 1 px gap.

**Sheet (pad editor, settings).** 340 wide, `--chassis-base`, radius 28, padding 16, gap 18. Header: title (UI/Readout, `--chassis-ink`) and a "Done" key. Each field has a UI/Label `--chassis-ink-soft` label 6 px above an input (40 high, `--key-base`, radius 10, padding 0 12, UI/Key value, optional UI/Label meta on the right in `--key-ink-soft`).

**Favicon.** A cobalt (`#2b3bd4`) rounded square (radius 22%) with a white ring and a red (`#f0372b`) dot at the lower right, echoing the wordmark lamp. No letters. Provide SVG plus 192 and 512 PNG for the manifest; the maskable icon keeps the dot inside the safe zone.

## Focus and motion

- Focus ring: 2 px solid, 2 px offset. `--page-accent` on paper, `--chassis-ink` on the chassis.
- Press: 80 ms. State changes: 160 ms with `--ease-out`. The pad drain and phrase progress run in real time and linearly.
- The landing page has no scroll-triggered animation. The only moving thing on it is a pad someone has pressed.
- `prefers-reduced-motion`: confetti is replaced by a 1 s "Confetti" name-tag flash, and no pulsing.
