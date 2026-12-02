# Cue

A pocket console for shows and stand-ups: sound pads, a bleep key, phrases in five language packs, voice and camera tools. Runs in the browser. Nothing is uploaded.

Live: https://tanzir71.github.io/cue/ (console: https://tanzir71.github.io/cue/app/)

## What works now

- The console at `/app/`: the Deck (sounds board) and the Pill, with 15 synthesised factory sounds in bank A and empty banks B and C.
- Play pads by mouse, touch or keyboard (`1`–`4`, `Q`–`R`, `A`–`F`, `Z`–`V`; `[` and `]` change bank). One-shot, loop, hold and toggle modes; pads drain as they play; Esc stops everything.
- Pad editor (right-click, long-press or Shift + the pad's key): rename, load your own sound (wav, mp3, ogg, m4a; up to 20 MB and 60 s, kept in your browser), play mode, volume, Allowed in calls, remove.
- Hold Space (or the bleep key) for the bleep tone. Live switch (Shift+L) with Headphones and Call output pickers in Settings; use VB-CABLE to reach desktop call apps.
- Float the Pill or the Deck above other windows (Document Picture-in-Picture, or a popup elsewhere). Contexts, finishes and pads are saved in your browser.
- Installable, and works offline after the first visit.
- The landing page's hero Pill plays, and picking a finish there sets the console's default.
- Phrase board in the Deck (the Phrases key, or `B`): 160 idioms, proverbs, reactions and rare words in Arabic, French, Spanish, Chinese, and Malay and Indonesian, spoken in Tanzir's cloned voice. Keys `1`–`8` play, `[` and `]` change category, Meanings and Say it hide or show those lines. Right-click or long-press a phrase for Copy for chat, Save clip and Copy text, or drag a key into a chat to send the clip. A language plays offline once opened.
- The landing page's phrase board and "When pigs fly" keys play.
- Microphone: press Turn on mic in the Deck. Clean-up (high-pass, RNNoise noise suppression, compressor, limiter), Gain and Monitor knobs live in Settings until the Desk arrives. Your cleaned-up voice always goes to the Call output; voice effects, pads, phrases and the bleep join it only when Live.
- Voices: Natural, Deep, Bright, Robot, Radio and Cave, matched in loudness. Tap the voice key (or Alt+1 to 6) to keep one, hold to borrow it. M mutes the mic everywhere; the bleep cuts it while held; Duck music drops loops under your voice.
- Record from the wordmark menu: your processed voice plus everything sent to the recording mix, saved as a WebM/Opus file on this computer.
- Still to come: the Desk and camera, and the browser extension (see `docs/milestones.md`).

## Develop

Node 20 or later. Every script works in PowerShell.

```powershell
npm install
npm run dev          # local server
npm run typecheck
npm test
npm run build        # BASE_PATH defaults to /cue/
npm run shots        # screenshots of the built site in .shots/ (needs: npx playwright install chromium)
npm run voices       # phrase voices, see docs/phrases/README.md
node scripts/fonts.mjs   # regenerate src/styles/fonts.css after a font package update
node scripts/icons.mjs   # regenerate the app icons in public/icons/ from public/favicon.svg
```

The design record lives in `docs/`; start with `HANDOVER.md`.

## Licence

MIT. Fonts are under the SIL Open Font License.
