# Changelog

## M7: Cue for Windows, sound (2026-12-06)

- A Tauri 2 tray app around the same console (WebView2): one instance, close hides to the tray, Start with Windows starts hidden, links open in the browser, mic and camera allowed for its own pages only.
- The call mix goes to VB-CABLE's CABLE Input by itself; "System default" never opens CABLE Output as Cue's mic (on any Cue, web included); a first-run sheet explains the setup.
- Global shortcuts from a keyboard hook: Ctrl+Shift+1 to 9 while the call app is in front, hold-to-bleep on Ctrl+Shift+5, the Pill window on Ctrl+Shift+0. The Pill window shares its UI with the extension popup.
- Settings in the app: Start with Windows, the shortcuts in any app, the VB-CABLE state and "Version x is out", read once a day from the site's `desktop/version.json`.
- `/download/` with the installer, the SmartScreen note and the VB-CABLE steps for Slack, Zoom and Teams; the landing's desktop row links to it; privacy and credits name the app.
- The site's version is now 0.7.0; the extension zip on the `m6` release keeps 0.6.0 (`extensionVersion` in `src/site.config.ts`).

## Fix: phrase clips (2026-12-02)

- 57 phrase clips ran on after the phrase: a pause, then a burst of unrelated syllables, mostly after short Arabic phrases. Each is now cut just after the phrase, with no re-encode. Real two-part proverbs keep both halves.
- `content/phrases/voices.cuts.json` lists the cuts; `npm run voices:cuts` applies them and `--scan` finds new ones. `npm run voices` applies them too.
- Tak apa lah lost a word in synthesis; it's now generated from "Tak apa, lah." (a `tts` field; the phrase is unchanged).
- Clip URLs carry a version from `index.json`, so the browser fetches the fixed clips instead of serving cached ones.
- A new version of the site now takes effect when the console is opened or reloaded, before anything is pressed. Before, it waited until every Cue tab was closed. It still never reloads a console that's in use.

## M6: call extension (2026-12-02)

- Spike: bridge A (WebRTC loopback between the console tab and the meeting page) chosen; about 50 ms added to audio, 1280 × 720 video, recovers from a console reload in about 2 s.
- MV3 extension in `extension/`: Cue Mic and Cue Camera in Meet, Teams, Zoom and Slack in the browser; the browser's own permission still decides; the real device if the console doesn't answer.
- The console opens pinned when a call needs it; the toolbar popup is the Pill with the Me only / Live switch; ten global shortcuts, four with keys.
- `npm run extension` builds the zip; `/install/` has the steps for Chrome and Edge, and "Add to Chrome" links to it.
- Store listing text, permission notes and screenshots prepared for the owner.

## M5: Desk, camera and OBS (2026-12-02)

- The Desk at 1200 × 760 with both boards, the mic column, the camera column and the outputs footer; sheets open over the camera column.
- Camera preview and output (1280 × 720 at 30 fps) through a WebGL2 compositor: Natural, Soft light, Blur and Backdrop, with MediaPipe's selfie segmenter in a worker (self-hosted model and WASM).
- Moments: Name tag, Be right back, 5-minute timer and confetti (a name tag flash with reduced motion), shared by the camera output and the overlay.
- OBS link over obs-websocket v5: Settings fields, reconnect with backoff, the OBS bank for scenes, recording and the replay buffer, and triggers sent as custom events.
- The OBS overlay at `/app/obs/`: transparent 1920 × 1080 page that plays factory pads and phrases and draws the moments.

## M4: microphone and voice (2026-12-02)

- Mic first run, blocked and missing states; meter worklet with a 300 ms release and the "Too loud" rule.
- Clean-up chain: 80 Hz high-pass, RNNoise (self-hosted WASM) with a delay-matched dry path, compressor and limiter, all on one knob; Gain and Monitor.
- Six voices built at once and crossfaded in 30 ms, each trimmed to within 0.1 dB of Natural; our own pitch-shift worklet.
- Mute and the bleep cut the mic on every output; ducking under your voice; the clean voice to the call in Me only, the effect voice when Live.
- Recorder: WebM/Opus with its duration written in, saved through the save picker or a download.

## M3: phrase board (2026-12-02)

- 160 phrases in five language packs, voiced in the owner's cloned voice with the Speechify CLI (`simba-3.0`).
- Deck phrase board: language switch, categories, eight keys, Meanings and Say it, keys 1 to 8, `[` `]` and `B`.
- Engine: phrases bus, one phrase at a time, silence trimmed and loudness evened out at decode, clips cached for offline use.
- Phrase menu with Copy for chat, Save clip and Copy text; drag a key out to drop its MP3.
- Landing page phrase board and "When pigs fly" keys play; credits name the voice.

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
