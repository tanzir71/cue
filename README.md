# Cue

A pocket console for shows and stand-ups: sound pads, a bleep key, phrases in five language packs, voice and camera tools. Runs in the browser. Nothing is uploaded.

Live: https://tanzir71.github.io/cue/

## What works now

- M0: the site, its deploy pipeline and a placeholder page. The console arrives over the next milestones (see `docs/milestones.md`).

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
```

The design record lives in `docs/`; start with `HANDOVER.md`.

## Licence

MIT. Fonts are under the SIL Open Font License.
