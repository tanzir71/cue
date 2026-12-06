# Cue

A pocket console for shows and stand-ups: sound pads, a bleep key, phrases in five language packs, voice and camera tools. Runs in the browser. Nothing is uploaded.

Live: https://tanzir71.github.io/cue/ (console: https://tanzir71.github.io/cue/app/, Cue for Windows: https://tanzir71.github.io/cue/download/)

## What works now

- The console at `/app/` in three sizes: the Pill, the Deck and the Desk (1200 × 760, both boards and the camera), with 15 synthesised factory sounds in bank A and empty banks B and C. Switch sizes from the wordmark menu or the Desk rail.
- Play pads by mouse, touch or keyboard (`1`–`4`, `Q`–`R`, `A`–`F`, `Z`–`V`; `[` and `]` change bank). One-shot, loop, hold and toggle modes; pads drain as they play; Esc stops everything.
- Pad editor (right-click, long-press or Shift + the pad's key): rename, load your own sound (wav, mp3, ogg, m4a; up to 20 MB and 60 s, kept in your browser), play mode, volume, Allowed in calls, remove.
- Hold Space (or the bleep key) for the bleep tone. Live switch (Shift+L) with Headphones and Call output pickers in Settings; use VB-CABLE to reach desktop call apps.
- Float the Pill or the Deck above other windows (Document Picture-in-Picture, or a popup elsewhere). Contexts, finishes and pads are saved in your browser.
- Installable, and works offline after the first visit.
- The landing page's hero Pill plays, and picking a finish there sets the console's default.
- Phrase board in the Deck (the Phrases key, or `B`): 160 idioms, proverbs, reactions and rare words in Arabic, French, Spanish, Chinese, and Malay and Indonesian, spoken in Tanzir's cloned voice. Keys `1`–`8` play, `[` and `]` change category, Meanings and Say it hide or show those lines. Right-click or long-press a phrase for Copy for chat, Save clip and Copy text, or drag a key into a chat to send the clip. A language plays offline once opened.
- The landing page's phrase board and "When pigs fly" keys play.
- Microphone: press Turn on mic in the Deck. Clean-up (high-pass, RNNoise noise suppression, compressor, limiter), Gain and Monitor knobs sit on the Desk, and in Settings for the Pill and the Deck. Your cleaned-up voice always goes to the Call output; voice effects, pads, phrases and the bleep join it only when Live.
- Voices: Natural, Deep, Bright, Robot, Radio and Cave, matched in loudness. Tap the voice key (or Alt+1 to 6) to keep one, hold to borrow it. M mutes the mic everywhere; the bleep cuts it while held; Duck music drops loops under your voice.
- Record from the wordmark menu (the Record key on the Desk): your processed voice plus everything sent to the recording mix, saved as a WebM/Opus file on this computer.
- Camera on the Desk: preview with four looks (Natural, Soft light, Blur, Backdrop). Blur and Backdrop find you with MediaPipe's selfie segmenter, running on your computer from files served by this site.
- Moments: Name tag (name and role in Settings), Be right back (mutes the mic until you turn it off), a 5-minute timer and confetti, drawn into the camera output.
- Outputs footer on the Desk: choose whether pads and voice go to Headphones, Recording, OBS and Call.
- OBS: in Settings, enter the OBS WebSocket address and password and press Connect. The Banks control gains an OBS bank (scenes on the first 14 pads, `1` to `X`; Record in OBS on `C`; Save replay on `V`). Copy the browser source URL into an OBS Browser source (1920 × 1080) to show moments and play pads and phrases in OBS's mix; the overlay lives at `/app/obs/`.
- Call extension for Chrome and Edge: adds Cue Camera and Cue Mic to Google Meet, Microsoft Teams, Zoom and Slack in the browser. Pick them in the meeting and the call gets the console's camera output and call mix, over a WebRTC link that stays on your computer. The toolbar popup is the Pill with the Me only / Live switch. Ctrl+Shift+1 to 4 fire pads while another app has focus; more shortcuts can be set. Install it from the zip on the GitHub release: https://tanzir71.github.io/cue/install/
- Not in the Chrome Web Store or Edge Add-ons yet (the listings are the owner's; see `docs/build/store-listing.md`).
- Cue for Windows: the same console as a tray app for Slack, Zoom and Teams on the desktop. It sends the call mix to VB-CABLE's CABLE Input by itself (the call app picks CABLE Output as its mic) and never uses CABLE Output as its own mic. Ctrl+Shift+1 to 9 work while the call app is in front, with Ctrl+Shift+5 bleeping for as long as it's held; Ctrl+Shift+0 shows the Pill in an always-on-top window. Close hides it to the tray; Start with Windows starts it there. A first-run sheet explains VB-CABLE, and Settings says when a newer version is out. The installer is per user and not signed yet: https://tanzir71.github.io/cue/download/

## Develop

Node 20 or later. Every script works in PowerShell.

```powershell
npm install
npm run dev          # local server
npm run typecheck
npm test
npm run build        # BASE_PATH defaults to /cue/
npm run shots        # screenshots of the built site in .shots/ (needs: npx playwright install chromium)
npm run extension    # the call extension: dist-extension/ and release/cue-extension-<version>.zip
npm run desktop      # Cue for Windows: release/Cue-Setup-<version>.exe (needs Rust and the VS C++ build tools)
npm run desktop:dev  # a debug build of Cue for Windows, then run it
cargo test --manifest-path desktop/src-tauri/Cargo.toml   # the shortcut matching
npm run voices       # phrase voices, see docs/phrases/README.md
npm run voices:cuts  # cut the extra sound after a phrase clip (needs ffmpeg); --scan lists candidates
node scripts/fonts.mjs   # regenerate src/styles/fonts.css after a font package update
node scripts/icons.mjs   # regenerate the app icons in public/icons/ from public/favicon.svg
```

The design record lives in `docs/`; start with `HANDOVER.md`.

## Licence

MIT. Fonts are under the SIL Open Font License.
