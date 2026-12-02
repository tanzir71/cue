# Console: Pill, Deck, Desk and the phrase board

References: `pill-*.png`, `deck-*.png`, `desk-*.png`, `phrases-*.png`, `finishes.png`. Components and states are in `system.md`.

## Sizes

| Size | Dimensions | Where it lives |
|---|---|---|
| Pill | 596 × 68 | Floating window (Document Picture-in-Picture), or the app tab at its smallest |
| Deck | 372 × 628 (Sounds), 372 × 780 (Phrases) | Floating window, or centred in the app tab. On phones it is the whole app. |
| Desk | 1200 × 760 | The app tab. Scale it down (as a whole) on windows narrower than 1232 px. |

The app tab background is `--page-paper`. The console is centred, with 32 px of space around it.

## Shared behaviour

- **Live switch.** "Me only" sends everything to the Headphones output only. "Live to call" also sends pads, phrases, the bleep and voice effects to the Call output. The cleaned-up mic always goes to the Call output (M4). The wordmark lamp turns red while Live. Shortcut: Shift+L.
- **Contexts.** Stand-up, Client call, Podcast and Stream. Each one remembers its board, bank, phrase language and category, voice, Clean-up level, outputs and look. Switching context always goes back to "Me only". The default context is Stand-up; the last one used opens next time.
- **Wordmark menu.** This isn't designed. Click the wordmark to open a small sheet (built like the pad editor, 300 wide). It has a Size segmented control (Pill, Deck, Desk; Desk disabled until M5), a Finish segmented control (Cobalt, Graphite, Putty), and keys for "Float", "Settings" and "Install app". Esc closes it.
- **Float.** This opens the current size in a Document Picture-in-Picture window, sized exactly to the console. Audio keeps running in the main tab. Where Document PiP isn't available, open a popup window of the same size instead. The main tab shows `The console is floating. Close the floating window to bring it back.` (Body/M, centred.)

## Pill

Reference `pill-me-only.png`, `pill-live.png`. Padding 8, gap 16, radius 22, from left to right:

1. Wordmark, padded 0 4 0 10.
2. Voice keys, gap 8: mini pad `Mute` (toggle; it shows the Playing state while muted), mini pad `#@!` (hold to bleep, label in UI/Key).
3. Pads, gap 8: four mini pads for pads 1 to 4 of the current bank. Their labels come from the pad names, cut to 9 characters.
4. Level and size, gap 12: meter 56 wide, then mini pad `Deck` (opens the Deck).

## Deck: Sounds board

Reference `deck-me-only.png`, `deck-live.png`. Padding 14, gap 12, radius 28. Rows:

1. **Header**: Wordmark (left, padded 6) and Live switch (right).
2. **Context**: segmented control, filled: Stand-up, Client call, Podcast, Stream.
3. **Mic row**, gap 10: `Mute` key, meter (fills), and a voice key showing the current voice (`Natural voice`). Clicking the voice key cycles voices; holding it borrows the next one. Before the mic is on (M4), the meter row shows the key `Turn on mic` filling the row.
4. **Pads**: 4 × 4, gap 8, shortcuts by row: `1 2 3 4`, `Q W E R`, `A S D F`, `Z X C V`.
5. **Bottom**, gap 8: Bleep key (168 × 88), then a column of two keys filling the rest: `Duck music` (toggle) and `Phrases` (switches to the phrase board).

Right-click or long-press a pad, or press its shortcut with Shift, to open the **pad editor** next to the console (reference `deck-editing-a-pad.png`). Clicking an empty pad opens the editor too.

Pad editor fields:

| Field | Shows | Notes |
|---|---|---|
| Edit pad | title, `Done` key | |
| Name | input, shortcut on the right | |
| Sound | file name, duration on the right | Clicking it opens the file picker. Dropping a file on the sheet or on a pad also works. |
| Plays as | `One-shot`, `Loop`, `Hold`, `Toggle` | |
| Volume | knob | |
| Allowed in calls | toggle key, On by default | Hint: `Turn off to keep this pad in your headphones, even while live.` |
| Remove sound | text button | |

## Deck: Phrases board

References `phrases-deck-arabic-idioms.png`, `phrases-deck-arabic-live.png`, `phrases-deck-chinese-idioms.png`, `phrases-deck-french-idioms.png`, `phrases-deck-malay-idioms.png`, `phrases-deck-malay-proverbs.png`. Same header, context and mic rows, then:

4. **Language**: the Language switch, filled. Order: العربية, Français, Español, 中文, Bahasa. Arabic is the default. "Bahasa" is the Malay and Indonesian pack; its tooltip reads `Malay and Indonesian`.
5. **Category**: segmented control, filled: Idioms, Proverbs, Reactions, Rare words.
6. **Phrases**: 2 columns × 4 rows of phrase keys (104 high, gap 8), shortcuts `1` to `8` in reading order (left to right, top to bottom) for every language. Arabic keeps the same key order; only the text alignment inside each key flips.
7. **Bottom**, three keys filling the row: `Sounds` (back to the pads), `Meanings` (toggle, On by default), `Say it` (toggle, On by default).

Behaviour:

- Tap a key to play its phrase. A new phrase stops the one playing. Phrases go to the phrases bus: Me only or Live like pads, with "Allowed in calls" always on.
- Changing language keeps the category. Changing category keeps the language.
- The language and category are remembered per context.
- A key's tooltip (the `title` attribute, plus a long-press on touch) shows the full native text, the romanisation, the meaning, `Literally: …` and the pack's note, if any. For example:

  ```
  على راسي  'ala rasi
  With pleasure. Literally: on my head.
  Said when you are glad to do what someone asks.
  ```

- **Phrase menu** (not designed). Right-click a key, or long-press it on touch, to open a small sheet built like the wordmark menu, with three keys:
  - `Copy for chat` puts this text on the clipboard, ready to paste into Slack or any chat:

    ```
    على راسي ('ala rasi): With pleasure. Literally "on my head".
    ```

  - `Save clip` downloads the phrase's MP3, named `<id>.mp3`.
  - `Copy text` copies the native text only.
- **Drag a key out** (Chrome and Edge) to drop the clip into a Slack message or any app that takes files. Set `DownloadURL` on `dragstart` (`audio/mpeg:<name>.mp3:<absolute url>`). Test that Slack desktop on Windows accepts the drop; if it doesn't, the menu's Save clip covers it.
- A phrase without a recording is shown disabled, with the tooltip `No recording yet`.
- Malay and Indonesian keys add a line to the tooltip, `Used in Malaysia`, `Used in Indonesia` or `Used in Malaysia and Indonesia`, from the item's `where`. Their native text gets `lang="id"` for Indonesia-only items and `lang="ms"` otherwise (the pack's `htmlLang`). "Copy for chat" adds the region in brackets for MY and ID items only, for example `Jam karet (jahm KAH-ret): Always running late. Literally "rubber clock". (Indonesia)`.
- Shortcuts: `1` to `8` play; `[` and `]` change category; `B` switches between Sounds and Phrases.

## Desk

References `desk-podcast-me-only.png`, `desk-stream-live.png`, `phrases-desk-arabic-proverbs.png`. Padding 16, gap 16, radius 28.

**Rail**, space between:
- Left, gap 20: Wordmark, then the Context control.
- Right, gap 12: Size control (`Pill`, `Deck`, `Desk`), then the Live switch.

**Body**: three columns with 24 between them.

**Voice column** (300 wide), gap 28:
- Microphone: title row with `Microphone` (soft) and the device name; meter; three knobs (`Clean-up`, `Gain`, `Monitor`); keys `Mute` and `Duck music`.
- Voice: label, 2 × 3 voice keys (`Natural`, `Deep`, `Bright`, `Robot`, `Radio`, `Cave`), and the hint `Tap to keep a voice. Hold to borrow it for one sentence.`
- Music bed: title row with `Music bed` and the playing bed's name plus ", looping"; meter; the hint `Drops under your voice and comes back when you stop.`

**Board column** (fills, 480 at 1200):
- Title row: Board control (`Sounds`, `Phrases`).
  - Sounds board: Banks control (`Bank A`, `Bank B`, `Bank C`) on the right; 4 × 4 pads fill the height. Bottom row 88 high: Bleep key (fills), then a 180-wide column of `Stop all sounds` and `Edit pads`.
  - Phrases board: Language switch (300 wide) on the right, then the Category control, then 2 × 4 phrase keys filling the height. Bottom row: Bleep key, then `Meanings` and `Say it`.

**Camera column** (340 wide), gap 24:
- Camera: title row with `Camera` and the device name; preview 340 × 192, radius 14, with the name tag 12 px from the bottom-left corner when that moment is on.
- Looks: 2 × 2 keys (`Natural`, `Soft light`, `Blur`, `Backdrop`), one at a time.
- Moments: 2 × 2 keys (`Name tag`, `Be right back`, `5-minute timer`, `Confetti`). Name tag and Be right back are toggles; the timer is a toggle that counts down; Confetti fires once.

**Footer**, space between:
- Left, gap 12: `Record` key (On while recording), the timer (UI/Readout, `00:12:48`), then `Saved on this computer` (soft).
- Right, gap 8: `Pads and voice go to` (soft), then toggle keys `Headphones`, `Recording`, `OBS`, `Call`.

## Settings (not designed)

Open from the wordmark menu. Build it as a sheet with the same field pattern as the pad editor, 340 wide and scrollable.

| Field | Contents |
|---|---|
| Microphone | Device select |
| Camera | Device select (M5) |
| Headphones | Output device select |
| Call | Output device select |
| OBS (M5) | WebSocket address (default `ws://127.0.0.1:4455`), password, a `Connect` key |
| Keyboard | Read-only list of shortcuts |
| About | Version, `Source` link, `Sound credits` link |

Help text under the Call field (UI/Label, soft):

> To use Cue in desktop Zoom, Teams or Discord, install VB-CABLE (free, vb-cable.com), pick "CABLE Input" here, then choose "CABLE Output" as the microphone in your call app.

Show device names exactly as the browser gives them. Ask for permission only when a picker is opened.

## First run, empty and error states (not designed)

Use keys and UI/Label text inside the existing layout. Never use modals or toasts.

| When | What shows |
|---|---|
| Audio is locked until the first tap | Nothing. The first press unlocks it and plays. |
| Mic off (before M4, or not yet allowed) | Key `Turn on mic` in place of the meter |
| Mic permission denied | The meter row shows `Mic blocked. Allow it in the address bar, then try again.` with a `Try again` key |
| No mic found | `No microphone found. Plug one in and try again.` |
| Camera denied or missing | The preview area shows the same wording with "camera" (M5) |
| Call output not set but Live switched on | Live works for the headphones-only mix. The Call output label in Settings reads `Not set` |
| Sound file can't be read | Pad editor Sound field meta: `Can’t read this file` |
| Phrase pack fails to load | Phrase grid replaced by `Phrases didn’t load. Check your connection and try again.` and a `Try again` key |
| Document PiP unsupported | The Float key opens a popup instead, without saying so |

## Keyboard

Shortcuts work when the console window (or floating window) has focus and the focus isn't in a text field.

| Key | Action |
|---|---|
| `1`–`4`, `Q`–`R`, `A`–`F`, `Z`–`V` | Pads in the Sounds board (current bank) |
| `1`–`8` | Phrases in the Phrases board |
| `[` / `]` | Previous / next bank (Sounds) or category (Phrases) |
| `B` | Switch board |
| Space (hold) | Bleep |
| `M` | Mute |
| Shift+L | Me only / Live to call |
| Esc | Stop all sounds (and close any open sheet first) |
| Alt+1 … Alt+6 | Voices: tap keeps, hold borrows |
| Shift + a pad key | Edit that pad |

Global shortcuts, which work while another app (Slack, Zoom) has focus, come with the extension in M6. See `docs/build/desktop-apps.md`.

## Factory pads (bank A)

| Key | Name | Mode | Bus |
|---|---|---|---|
| 1 | Intro | One-shot | pads |
| 2 | Outro | One-shot | pads |
| 3 | Ad break | One-shot | pads |
| 4 | Stinger | One-shot | pads |
| Q | Applause | One-shot | pads |
| W | Rimshot | One-shot | pads |
| E | Airhorn | One-shot | pads |
| R | Crickets | One-shot | pads |
| A | Ta-da | One-shot | pads |
| S | Womp womp | One-shot | pads |
| D | Drum roll | Hold | pads |
| F | Record scratch | One-shot | pads |
| Z | Lo-fi bed | Loop | music |
| X | Tension | Loop | music |
| C | Hold music | Loop | music |
| V | empty | — | — |

Banks B and C start empty. Every factory sound is synthesised; recipes are in `docs/build/audio-engine.md`.
