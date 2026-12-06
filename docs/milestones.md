# Milestones

Each milestone ends with a push, a GitHub Pages deploy and a live check. Visitors and the owner can use whatever is live straight away. Gates for every milestone: `npm run typecheck`, `npm run build`, `npm test`, `npm run shots`, then compare with `docs/design/reference/`.

Live URL: `https://tanzir71.github.io/cue/` (console at `/cue/app/`).

Feature flags in `src/site.config.ts` decide what the landing page offers. Flip each one in the milestone that ships the feature.

| Flag | Flipped in |
|---|---|
| `consoleReady` | M2 |
| `phrasesReady` | M3 |
| `micReady` | M4 |
| `deskReady` | M5 |
| `extensionReady` | M6, once the store listing is live |

### Hero build-status line

While flags are off, the hero's small note (Body/S, under the buttons) shows a status line instead of "Free. Runs in Chrome and Edge. Nothing to install." It reuses that text slot and adds no new UI.

| State | Note text |
|---|---|
| M1 | Being built in public. The console opens here in the next update. |
| M2 | Sound pads are live. Phrases, voice and camera tools are on the way. |
| M3 | Pads and phrases are live. Voice and camera tools are on the way. |
| M4 | Pads, phrases and voice tools are live. The full desk and camera are on the way. |
| M5 onwards | Free. Runs in Chrome and Edge. Nothing to install. |

### Buttons

- "Open the console": until `consoleReady`, it reads "Follow the build" and links to the GitHub repo. After that it opens `/app/`.
- "Add to Chrome": hidden until M6. In M6 it links to `/install/` until `extensionReady`, then to the store listing.

---

## M0: repo, scaffold, deploy pipeline

**Before you start:** `gh auth status` passes; Node 20 or later.

**Docs:** `docs/build/deploy.md`, `docs/decisions.md`.

1. Confirm the GitHub login is `tanzir71` and that `tanzir71/cue` doesn't exist yet. If it does, stop and ask.
2. Add `.gitignore`: `node_modules`, `dist`, `.shots`, `.env*`, `*.log`, `public/phrases/_samples`, `content/phrases/voices.local.json`.
3. Scaffold Vite with TypeScript (strict), Preact and `@preact/signals`. Use the multi-page config, `BASE_PATH` and the `%BRAND_NAME%` plugin as described in `deploy.md`.
4. Fonts. Check each package with `npm view <pkg>` before installing:
   - `@fontsource/sofia-sans` (400, 600)
   - `@fontsource/sofia-sans-condensed` (700, 800)
   - `@fontsource/sofia-sans-semi-condensed` (500, 600)
   - `@fontsource-variable/noto-sans-arabic`: use the width-axis file if the package has one, so `font-stretch: 87.5%` works; otherwise `@fontsource/noto-sans-arabic` 500 and 600
   - `@fontsource/noto-sans-sc` (400, 500). It ships unicode-range chunks, so visitors download only the characters they need.

   If a package is missing, download the font from Google Fonts (OFL) into `src/fonts/` and write the `@font-face` rules yourself.
5. Copy `docs/design/tokens.css` to `src/styles/tokens.css`. Write `base.css`: reset, body on `--page-paper` with Body/M type, and focus rings (2px solid `--page-accent`, 2px offset; on chassis surfaces 2px solid `--chassis-ink`).
6. Add `src/brand.ts` and `src/site.config.ts` with every flag `false`.
7. Placeholder `index.html`: the wordmark (Paper), one line "Cue is being built in public." and a link to the repo.
8. Add the Pages workflow, `README.md`, `CHANGELOG.md`, `LICENSE` (MIT unless the owner said otherwise) and `scripts/shots.mjs`. Add `"voices"` to the npm scripts; the generator already exists.
9. Create the repo, push, enable Pages, watch the run.

**Live check:** the URL loads; the wordmark renders in Sofia Sans Condensed from your own origin; the Network panel shows no third-party requests.

---

## M1: landing page

**Docs:** `docs/design/landing.md`, `docs/design/system.md`, `docs/design/console.md` (exhibits only), `docs/design/figma-nodes.md`, `reference/landing-1440.png` and the console references.

1. Build the shared UI components in `src/ui/` exactly as specified in `system.md`, with every state. They are reused by the app from M2 on.
2. Build Pill, Deck (Sounds and Phrases boards), Desk (Sounds and Phrases boards), the meeting mock and the device menu as display-only views.
3. Build the landing page as static HTML. Text stays in the HTML so it reads without JavaScript. Mount the exhibits as Preact islands into placeholders with a fixed aspect ratio, so nothing shifts when they load.
4. Apply the responsive rules in `landing.md`. Nothing may scroll horizontally at 390 px.
5. Add the hero build-status line and the button rules above.
6. Pages: `privacy/` and `credits/`, with the copy in `landing.md`.
7. Head tags: title, description, Open Graph tags and image. Generate `og.png` at 1200 × 630 from the hero with the shots script and commit it. Add an SVG favicon (see `system.md`) and a theme colour.

**Live check:** at 1440 the page matches `reference/landing-1440.png` section by section; at 390 nothing scrolls sideways and all text is readable; the footer links work; no italics anywhere (search the built CSS for `italic`).

---

## M2: sound pads (Pill and Deck)

**Docs:** `docs/design/console.md` (Pill, Deck sounds board, pad editor, wordmark menu, settings, keyboard), `docs/build/audio-engine.md` (sections 1 to 6).

1. App shell at `/app/`. It opens on the Deck, sounds board. Switch to the Pill from the wordmark menu or with the Deck key on the Pill. The Desk isn't available yet, so the menu doesn't offer it.
2. Audio engine core: context, buses, factory sounds, the four play modes, draining fill, three banks, "Stop all sounds" (Esc).
3. Pad editor: rename, load your own sound (wav, mp3, ogg, m4a, under 20 MB and 60 s), play mode, volume, "Allowed in calls", remove. Store sounds in IndexedDB.
4. Bleep key: in M2 it plays the bleep tone only; from M4 it also mutes the mic.
5. Live switch and outputs: Settings has Headphones and Call device pickers (`setSinkId`) and the VB-CABLE help text from `console.md`.
6. Float: Document Picture-in-Picture for the Pill and the Deck. Where it isn't supported, open a small popup window instead.
7. Contexts and finishes, persisted.
8. Keyboard map from `console.md`.
9. PWA: manifest, icons and service worker. The console works offline after the first visit.
10. Landing: flip `consoleReady`. The hero Pill becomes playable (factory sounds; its Deck key opens `/app/`). Clicking a finish on the landing page saves it as the app's default.

**Live check:** on the live site, play pads by mouse and keyboard; hold Space to bleep; float the Pill in Chrome; install the app; go offline, reload, and the pads still play; with VB-CABLE as the Call device, a test call hears pads only when Live.

---

## M3: phrase board

**Before you start:** the owner's Speechify CLI runs from this shell (the owner says Claude Code has access to it), and the owner has confirmed the terms (decision 4).

**Docs:** `docs/phrases/README.md`, `docs/design/console.md` (phrase board), `docs/build/audio-engine.md` (section 7), references `phrases-*.png`.

1. Voices, in the owner's cloned voice: follow `docs/phrases/README.md` steps 1 to 7. Find the clone in the CLI's voice list and put its ID in the gitignored `voices.local.json`. Never use a stock voice. The listening check is a hard stop: send the six sample paths to the owner and wait for approval before generating everything.
2. Commit `public/phrases/**`, `voices.lock.json` and `index.json`. Check that `voices.local.json` is not staged.
3. Phrase board in the Deck (Board = Phrases): language switch, categories, eight phrase keys, Meanings and Say it toggles, and Sounds to go back.
4. Engine: phrases bus, loudness normalising and silence trimming at decode, one phrase at a time, lazy loading per language, runtime caching for offline use.
5. A phrase without audio shows normally but is disabled, with the tooltip "No recording yet".
   Add a vitest check over `content/phrases/*.json`: every category has 8 items, IDs are unique across packs, every meaning is 22 characters or fewer, and `where` is MY, ID or both when present.
6. Phrase menu and chat: Copy for chat, Save clip, Copy text, and dragging a key out as an MP3 (see `console.md` and `docs/build/desktop-apps.md`, layer 4).
7. Landing: flip `phrasesReady`. The Phrases section becomes live: its board plays, its language switch works, and each "Thank you" key plays.
8. Credits page: the phrase line from `landing.md` (the owner's voice, generated with Speechify).

**Live check:** all 160 items play, and none of them is a textbook basic. Malay and Indonesian keys show where they're used (Malaysia, Indonesia or both) in the tooltip. A pasted "Copy for chat" reads correctly in Slack, Arabic included. Arabic keys put the text and romanisation on the right and the meaning on the left (compare with `reference/phrases-deck-arabic-idioms.png`). Changing language keeps the category. Meanings and Say it hide and show those lines. After a language has been opened once, it plays offline.

---

## M4: microphone and voice

**Docs:** `docs/build/audio-engine.md` (sections 8 to 12), `docs/design/console.md` (mic row, voices, first run, errors).

1. Mic first run: the Deck's mic row shows "Turn on mic" until permission is granted. Handle "denied" and "no mic found" with the copy in `console.md`.
2. Meter, Clean-up knob (high-pass filter, RNNoise, compressor, limiter), Gain, Monitor (warn about headphones).
3. Voices: Natural, Deep, Bright, Robot, Radio and Cave. Tap keeps a voice; hold borrows it.
4. Mute (M), the bleep key now mutes the mic as well, and ducking puts the music bed under the voice.
5. Call output carries the cleaned-up mic. Voice effects, pads, phrases and the bleep reach the call only when Live.
6. Recorder: Record key and timer; save as WebM/Opus (File System Access API, or a download as fallback). "Saved on this computer".
7. Flip `micReady`.

**Live check:** with VB-CABLE as the Call device and "CABLE Output" as the mic in a test call, the other side hears a cleaned-up voice; voices and pads only when Live; the bleep cuts the voice; the music bed ducks when you speak; a recording saves and plays back. Repeat the call check in a Slack desktop huddle (`docs/build/desktop-apps.md`, layer 1).

---

## M5: Desk, camera and OBS

**Docs:** `docs/design/console.md` (Desk), `docs/build/camera-and-obs.md`, references `desk-*.png` and `phrases-desk-arabic-proverbs.png`.

1. Desk at 1200 × 760 with both boards. The wordmark menu and the Desk rail switch between Pill, Deck and Desk.
2. Camera: preview and the looks Natural, Soft light, Blur and Backdrop (MediaPipe model self-hosted).
3. Moments: Name tag (editable name and role), Be right back, a 5-minute timer and confetti, composited into the camera output.
4. Outputs footer: Headphones, Recording, OBS and Call toggles.
5. OBS: connection settings, the Bank C "OBS" option (scenes and recording as pads), and the overlay view at `/app/obs/` driven by OBS WebSocket custom events.
6. Flip `deskReady`.

**Live check:** the Desk matches the references; looks run at 30 fps on a mid-range laptop; in OBS the browser source shows moments and plays pads triggered from the console.

---

## M6: call extension

**Docs:** `docs/build/extension.md`.

1. Spike, 1 to 2 days: prove that "Cue Mic" and "Cue Camera" appear in Google Meet's device list and carry the console's output. Report the chosen bridge to the owner before building the rest.
2. Build the MV3 extension in `extension/`: device patching (Slack in the browser included), the bridge, a popup with the Pill, and global shortcuts (`docs/build/desktop-apps.md`, layer 3).
3. Release: attach a zip to a GitHub release and publish the install steps at `/install/`. Show "Add to Chrome", linking to `/install/`.
4. Owner submits to the Chrome Web Store and Edge Add-ons. Once listed, flip `extensionReady` and point the button at the store.

**Live check:** in Meet, Teams (web), Zoom (web) and a Slack huddle in the browser, the two devices appear; in a Slack desktop huddle, Ctrl+Shift+1 to 4 fire pads while Slack has focus; a second participant sees the look and the name tag and hears the voice, plus pads when Live.

---

## M7: Cue for Windows, sound

**Docs:** `docs/build/desktop-apps.md`, layer 5. Owner decisions (2026-12-06): Windows only, sound first, VB-CABLE as the mic, the installer unsigned for now.

1. Spike: the built console in a Tauri 2 window (WebView2). Secure context, AudioWorklet, RNNoise WASM, the camera model, the mic without a prompt, `setSinkId` to CABLE Input from the AudioContext and an `<audio>` element.
2. Shell (`desktop/src-tauri/`): tray menu in words, close hides to the tray, one instance, Start with Windows (starts hidden), the window fits the console, a frameless always-on-top Pill window, links open in the default browser, mic and camera allowed for the app's own pages only.
3. Desktop link: the console takes shortcuts, tray entries and the Pill window's keys over Tauri events, through the same checks as the extension (`src/app/desktop.ts`). The Pill UI is shared with the extension popup (`src/views/RemotePill.tsx`).
4. Global shortcuts: a low-level keyboard hook for Ctrl+Shift+0 to 9, with hold-to-bleep on Ctrl+Shift+5. Matched keys are swallowed. Rust unit tests for the matching.
5. VB-CABLE: CABLE Input becomes the Call output when none is set; "System default" never opens CABLE Output as Cue's mic; a first-run sheet; Settings gets Start with Windows, the shortcuts and the VB-CABLE state.
6. Release: `npm run desktop` builds `release/Cue-Setup-<version>.exe` (NSIS, per user). Attach it to the `m7` GitHub release. `/download/` has the steps, the site serves `desktop/version.json` for the update note, and the landing's desktop row links to it.

**Live check:** install from `/download/`; with a window of another app in front, Ctrl+Shift+1 plays a pad, Ctrl+Shift+5 bleeps while held and Ctrl+Shift+0 shows the Pill; a page listening to CABLE Output hears pads only in Live; the same with the main window hidden in the tray. Owner, batched: a Slack desktop huddle with a second person (voice in Me only; pads, phrases and the bleep in Live), then Zoom and Teams desktop.

## M8: Cue Camera on Windows (planned)

A system-wide Cue Camera through the Windows 11 virtual camera API (`MFCreateVirtualCamera`, build 22000 and later): a COM media source registered by an optional installer step (one admin prompt), the camera created for the current user while Cue runs, and frames from the console's camera output to the media source through shared memory. The spike is that last step. It gets its own plan when M7 is live.

---

## After M8 (not in this handover)

A Slack app for `/cue` and status; live captions and a clip catcher; phone as remote; MIDI and Stream Deck pads; a native helper with a system-wide virtual camera; packs of your own phrases; more languages; meanings in other languages.
