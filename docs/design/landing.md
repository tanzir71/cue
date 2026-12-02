# Landing page

Figma frame `11:2111`, 1440 wide. Reference: `reference/landing-1440.png`. Background `--page-paper` unless a section says otherwise. The content column is 1200 wide (120 px side padding) and left-aligned throughout; nothing is centred except text inside buttons and keys.

The exhibits are the real console components in display mode (M1) and live mode (from M2 as flagged). Mount each one into a placeholder with a fixed aspect ratio so the layout doesn't shift while it loads.

Copy below is exact. `\n` is a deliberate line break: keep it at 768 px and wider, and let the text wrap naturally below that.

## 1. Nav (`11:2112`)

Height 96, padding 0 120. Left: Wordmark (Paper). Right: links (UI/Key, `--page-ink`, 36 px apart) and a 44-tall Secondary button.

| Link | Target |
|---|---|
| Tools | `#deck` |
| Phrases | `#phrases` |
| In calls | `#calls` |
| With OBS | `#where` |
| Source | GitHub repo |
| Button "Open the console" | see the button rules in `milestones.md` |

Below 900 px, hide the text links and keep the wordmark and button. There's no hamburger menu.

## 2. Hero (`11:2124`)

Padding 40 120 120, gap 56.

- Headline, Display/XL: `A pocket console for\nshows and stand-ups.`
- A row with space between, aligned to the top:
  - Left: the **Pill** at actual size (596 × 68, Me only). Under it, 16 px down and 18 px in, the caption (UI/Label, `--page-ink-soft`): `Actual size. It floats over whatever you have open.`
  - Right column, 480 wide, gap 28:
    - Lead, Body/L `--page-ink`: `Cue is a sound-pad console that shrinks to the size of a toolbar: mute, a bleep key and four sounds, always on top. Open it up for voice effects, phrases in Arabic and four more languages, mic clean-up and camera extras.`
    - Buttons, gap 12: Primary `Open the console`, Secondary `Add to Chrome` (button rules in `milestones.md`).
    - Note, Body/S `--page-ink-soft`: `Free. Runs in Chrome and Edge. Nothing to install.` (replaced by the build-status line until M5).

From M2 the hero Pill is live: its pads play the factory sounds, the bleep key plays the tone, and its Deck key opens `/app/`.

## 3. Deck (`11:2163`, id `deck`)

Padding 96 120, gap 64.

- Heading row, space between, aligned to the bottom:
  - Display/L: `It grows when\nyou need it.`
  - Body/L `--page-ink-soft`, 480 wide: `Open the Deck for sixteen pads, your voices and the live switch. Everything on it works from the keyboard.`
- Row, gap 80: the **Deck** (Me only, Sounds), then a 2 × 2 grid of notes (gap 48 both ways). Each note is a demo panel (`--chassis-base`, 128 high, radius 20, padding 16, content centred, gap 8), then 16 px down the title (Body/M Strong) and the body (Body/M `--page-ink-soft`), 6 apart.

| Title | Body | Demo |
|---|---|---|
| A bleep key | Hold it to cover what you just said. It stops when you let go. | Bleep key, Held |
| Pads that show their time | The dark fill drains as a sound plays, so you can see when it ends. Loops stay full. | Pads: Rimshot (W) idle, Applause (Q) playing, Lo-fi bed (Z) looping |
| Tap to keep, hold to borrow | Tap a voice to stay in it. Hold one to use it for a single sentence, then drop back. | Keys: Natural (on), Robot, Radio |
| One knob for a better mic | Clean-up runs a rumble filter, noise removal, a compressor and a limiter, in that order. | Knob "Clean-up" at 60, gap 24, meter 140 wide |

## 4. Desk (`11:2388`)

Padding 48 120 120, gap 40.

- Display/M: `Open the whole desk\nfor a real session.`
- The **Desk** (Board Sounds, context Podcast, Me only), 1200 × 760.
- Captions row, padding 0 16, gap 24. Title Body/M Strong, body Body/M `--page-ink-soft`:

| Width | Title | Body |
|---|---|---|
| 300 | Your voice | Meter, clean-up, gain and six voices. Music ducks under you while you talk. |
| fill | Pads and phrases | Sixteen pads in three banks, and a phrase board one tap away. One key stops every sound. |
| 340 | Your camera | Soft light, blur or a backdrop, plus a name tag, a be-right-back card, a timer and confetti. |

## 5. Phrases (`21:4074`, id `phrases`)

Padding 96 120 120, gap 56.

- Heading row, space between, aligned to the bottom:
  - Display/L: `A phrase board,\nArabic first.`
  - Body/L `--page-ink-soft`, 480 wide: `Idioms, proverbs, reactions and words English has no word for. Each key shows the phrase, how to say it and what it means. French, Spanish, Chinese, and Malay and Indonesian are one tap away.`
- **Board panel**: `--chassis-base`, radius 28, padding 16, gap 12.
  - Controls row, space between: the Language switch (Arabic, 420 wide) on the left and the Category control (Idioms selected, hugging its labels) on the right.
  - Two rows of four phrase keys, 104 high, gap 8: the eight Arabic idioms in pack order, with shortcuts 1 to 8. In the design the first key shows the Playing state.
  - From M3 the panel is live: keys play, and the language and category controls work.
- Row "Five languages", gap 48:
  - Left, 300 wide: `When pigs fly, five ways` (Body/M Strong), then `Every language has its own way to say never. Switch languages and the board follows, with the meaning in English.` (Body/M `--page-ink-soft`), gap 8.
  - Right: five phrase keys filling the row (about 164 wide each), 112 high, on the paper background, with no shortcut. Here the meaning line shows the **literal** translation, because the heading already gives the meaning:

| Native | Say | Shown as meaning |
|---|---|---|
| في المشمش | fil-mishmish | In apricot season |
| Quand les poules auront des dents | kahn lay POOL oh-ROHN day DAHN | When hens have teeth |
| Cuando las ranas críen pelo | KWAN-doh lahs RAH-nahs KREE-en PEH-loh | When frogs grow hair |
| 太阳从西边出来 | tàiyáng cóng xībian chūlái | Sun rising in the west |
| Tunggu kucing bertanduk | TOONG-goo KOO-ching ber-TAHN-dook | Till cats grow horns |

- From M3 each of the five keys plays its phrase.
- Notes row, three equal columns, padding 0 16, gap 24:

| Title | Body |
|---|---|
| Literal meanings too | Hover or long-press a key for the literal translation and a note on when to say it. |
| Plays like any pad | Phrases stay in your headphones until you go live. Then the call hears them too. |
| Works offline | Every phrase is a short recording that ships with the app, so it plays without a connection. |

## 6. In calls (`12:2614`, id `calls`)

Background `--page-night`, padding 120, gap 64.

- Display/L `--page-on-night`: `Nobody hears the airhorn\nuntil you say so.`
- Row, space between:
  - Body/L `--page-on-night`, 480 wide: `Pads play in your headphones only. Flip the switch to Live to call and the lamp turns red: now the room hears them too.`
  - Column, 600 wide, gap 20. Two rows (gap 24, centred vertically), each a Live switch on a small chassis plate (`--chassis-base`, padding 10, radius 22) followed by Body/M `--page-on-night-soft`:
    - Me only: `Try a sound, check a level, line up a music bed.`
    - Live: `Pads, the bleep key and voice effects go out with your mic.`
- A meeting mock 1200 × 619 (the 1280 × 660 mock at 0.9375), radius 16, clipped:
  - The Pill (Live, Applause playing) at 0.9375 scale, centred horizontally, top 466.
  - A device menu 19 px from the right and 72 px from the top: `--page-paper-raised`, radius 14, padding 14, gap 12, 236 wide. Contents: `Your devices in this call` (UI/Small, soft). Then the Camera group: `Camera` (UI/Small, soft), `Cue Camera` (UI/Key), `Built-in webcam` (UI/Label, soft). Then the Microphone group: `Microphone`, `Cue Mic`, `USB condenser mic`.
  - The mock is a picture of a generic call. Draw the tiles as the flat placeholders in the design: no real people and no real product UI.

## 7. Where it works (`12:2724`, id `where`)

Padding 120, gap 56.

- Display/L: `It goes where you\nalready work.`
- Table: a 1 px `--page-rule` line above each row and below the last. Each row has padding 32 0 36 and gap 80, with the title (Display/XS, 440 wide) beside the body (Body/L `--page-ink-soft`, fill):

| Title | Body |
|---|---|
| Meet, Teams, Zoom and\nSlack in a browser | A Chrome and Edge extension adds Cue Camera and Cue Mic to the call’s device list. Pick them once. No driver, no admin rights. |
| OBS and anything\nthat streams | Add Cue as a browser source and it lands in your mix. Pads can switch scenes, mute sources and start a recording over OBS WebSocket. |
| Slack, Zoom and Teams\non the desktop | Send your voice through VB-CABLE and video through OBS Virtual Camera. The Pill floats above any app, and Ctrl+Shift+1 to 9 fire pads while Slack has focus. |
| Messages in Slack\nand other chats | Copy a phrase with its meaning, or drag its key into a message to send the clip. Your team gets the joke and the translation. |

- Then Body/M `--page-ink`: `Sound and video are processed on your computer. Nothing is uploaded.`

## 8. Finishes (`12:2741`)

Padding 0 120 136. A row with space between, items centred vertically.

- Left, 400 wide, gap 16:
  - Display/M: `Pick a finish.`
  - Body/M `--page-ink-soft`: `Cobalt is the default. Graphite suits late sessions, Putty suits bright rooms.`
- Right: three rows (gap 20), each a Pill (Me only) in its finish followed, 24 px later, by its name in Body/M Strong: `Cobalt`, `Graphite`, `Putty`.
- From M2, clicking a row saves that finish as the app default (`localStorage`). Show the chosen row's name with `aria-current`, with no extra decoration.

## 9. Call to action (`12:2828`)

Background `--chassis-base` (Cobalt), padding 120, gap 48.

- Display/XL `--chassis-ink`: `Try it before\nyour next call.`
- Row, gap 24, centred vertically: two Secondary buttons, `Open the console` and `Add to Chrome` (gap 12, same rules as the hero), then Body/M `--chassis-ink-soft`: `Free and open source. Chrome and Edge, on Windows and Mac.`

## 10. Footer (`12:2837`)

Padding 36 120, space between.

- Left, gap 20: Wordmark (Paper), then `A tanziro.com tool` (Body/S soft, linked to https://tanziro.com).
- Right, UI/Key, 36 apart: `Source` (repo), `Privacy` (`privacy/`), `Sound credits` (`credits/`).

## Small pages

**Privacy** (title Display/L, body Body/M, 640 wide):

> Cue runs in your browser. Your microphone, camera, sounds and recordings are processed on your computer and never uploaded. Settings and the sounds you add are stored in this browser only; clearing site data removes them. This site uses no analytics and no cookies. Fonts and models are served from this site, not from third parties.

**Sound credits** (same layout):

> Factory sounds are made by Cue in code. Every phrase is spoken in Tanzir’s own voice, cloned and generated with Speechify. Fonts: Sofia Sans by Lettersoup and Botio Nikoltchev, Noto Sans Arabic and Noto Sans SC by Google, all under the SIL Open Font License.


## Responsive rules (no mobile design yet)

- **1200 px and wider:** as designed, with the 1200 column centred in the viewport.
- **768 to 1199 px:** side padding 48. Heading rows stack (heading, then lead, gap 24). Exhibits wider than the column scale down as a whole with `transform: scale()` from the top left; set the wrapper's height to the scaled height. The Deck notes grid becomes one column next to the Deck, or goes under it once the Deck plus notes don't fit.
- **Under 768 px:** side padding 20, section padding 64 vertically.
  - Everything stacks to one column. The Pill and Desk exhibits scale to the column width.
  - The Deck shows at full size if it fits; if not, it scales.
  - Phrase board panel: 2 columns × 4 rows.
  - The "When pigs fly" keys: 2 columns, the fifth key spanning both.
  - Where-it-works rows stack the title over the body.
  - Finishes: the Pills scale to the column width.
  - Type steps down as defined in `tokens.css`.
- Never let a scaled exhibit's text go below 9 px effective size on screen. If it would, show the Deck instead of the Desk, and the Pill's four pads instead of the whole Pill.
