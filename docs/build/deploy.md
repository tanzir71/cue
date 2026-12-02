# Repo, deploy and project layout

## Create the repo (M0)

Run in PowerShell from this folder:

```powershell
gh auth status                      # must be signed in; otherwise stop and ask the owner
gh api user --jq .login             # expect tanzir71
gh repo view tanzir71/cue           # must fail with "not found"; if the repo exists, stop and ask
git init -b main
git add -A
git commit -m "M0: handover and scaffold"
gh repo create tanzir71/cue --public --source . --remote origin --push --description "A pocket console for shows and stand-ups: sound pads, a bleep key, phrases in five language packs, voice and camera tools. Runs in the browser."
gh api -X POST repos/tanzir71/cue/pages -f build_type=workflow   # if it answers 409, Pages already exists: use -X PUT
gh run watch                        # wait for the first deploy
```

The handover docs stay in the repo under `docs/`. They are the project's design record.

## Pages workflow

Create `.github/workflows/deploy.yml`. Check the latest major version of each action when you create it, and use those.

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm test --if-present
      - run: npm run build
        env:
          BASE_PATH: /cue/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

## Project layout

```
index.html                 landing page
app/index.html             the console (Pill, Deck, Desk)
app/obs/index.html         OBS browser-source view (M5)
install/index.html         extension install steps (M6)
privacy/index.html         privacy note
credits/index.html         sound and voice credits
src/
  brand.ts                 name, repo URL, site URL
  site.config.ts           feature flags: consoleReady, phrasesReady, micReady, deskReady, extensionReady
  styles/                  tokens.css (from docs/design), base.css, landing.css, console.css
  ui/                      shared components: Key, Pad, MiniPad, Segment, LiveSwitch, Wordmark, Meter,
                           Knob, BleepKey, Button, PhrasePad, LanguageSwitch, NameTag, VideoTile
  views/                   Pill, Deck, Desk, PadEditor, Settings, WordmarkMenu
  landing/                 islands that mount live exhibits into the static landing page
  engine/
    audio/                 context, buses, pads, factory sounds, bleep, voices, clean-up, ducking, recorder
    phrases/               pack loading, audio loading and normalising
    camera/                capture, segmentation, looks, moments, compositor (M5)
    obs/                   obs-websocket client and overlay sync (M5)
  state/                   signals store, persistence (localStorage and IndexedDB)
content/phrases/           phrase packs, voices.config.json, voices.lock.json
public/
  phrases/<lang>/<id>.mp3  generated phrase audio, plus index.json
  models/                  MediaPipe model files (M5)
  icons/, manifest.webmanifest
extension/                 Chrome/Edge extension, its own Vite build (M6)
scripts/
  voices/generate.mjs      Speechify generator (already written)
  shots.mjs                Playwright screenshots of the built site
docs/                      this handover
```

## npm scripts

```json
{
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "shots": "node scripts/shots.mjs",
  "voices": "node scripts/voices/generate.mjs"
}
```

`scripts/shots.mjs` builds the site, starts `vite preview`, and saves screenshots to `.shots/` (gitignored). It shoots `/` at 1440 and 390 wide and `/app/` at 1440, and from M2 also the Pill and Deck at their own sizes. Use Playwright with Chromium only (`npx playwright install chromium`).

## Vite config notes

- `base: process.env.BASE_PATH ?? '/cue/'`.
- Multi-page build: list every HTML entry in `build.rollupOptions.input`.
- A tiny plugin replaces `%BRAND_NAME%` in HTML with `brand.name`.
- AudioWorklet modules: import with `?url` and load with `audioWorklet.addModule(url)`.
- PWA: `vite-plugin-pwa` (dev dependency) with `registerType: 'autoUpdate'`. Precache the app shell, fonts and factory code. Cache phrase audio at runtime per language (cache-first).
