# Decisions

## Already decided (build with these)

| Topic | Decision | Why |
|---|---|---|
| Product name | "Cue" is a working name. Keep it in `src/brand.ts` and in HTML through a `%BRAND_NAME%` placeholder, so a rename is one edit. | Not trademark-checked yet. "Prism" must not be used: PRISM Live Studio is in the same category. |
| Repository | Public repo `tanzir71/cue`, default branch `main`. | GitHub Pages on a free plan needs a public repo; the owner's tools are fork-friendly. |
| Hosting | GitHub Pages through GitHub Actions. Base path comes from `BASE_PATH` (default `/cue/`), so the site can later move to tanziro.com or a custom domain with `BASE_PATH=/`. | Static, free, deploys on every push. |
| Stack | Vite, TypeScript (strict), Preact with `@preact/signals`. The landing page is static HTML with small Preact islands for the live exhibits. | Small runtime (about 10 KB), with components shared between landing and app. |
| Browsers | Chrome and Edge on desktop first. Firefox 151 and later as best effort. The Safari landing page must work; the Safari console is best effort. | Document Picture-in-Picture, `setSinkId`, Web MIDI and WebHID are Chromium-first. |
| Factory sounds | Synthesised in code at startup (Web Audio `OfflineAudioContext`). No third-party sound files in the repo. Users can load their own sound onto any pad. | No licensing risk, nothing to download. |
| Phrase voices | The owner's own cloned voice for every language, generated with the owner's Speechify CLI (model `simba-3.0`, because CLI 0.0.2 doesn't offer `simba-3.5`; owner approved 2026-12-02; locale passed per language) and committed as MP3 in `public/phrases/`. The clone's ID stays in the gitignored `voices.local.json`. No stock voices unless the owner asks. | The owner asked for it. Files can be sent to calls and recordings and work offline. Browser speech synthesis can't be routed into Web Audio. |
| Phrase languages | Arabic (primary, listed first, opens by default), then French, Spanish, Chinese (Mandarin, simplified), and Malay and Indonesian. Meanings are in English. | The owner asked for these. |
| Malay and Indonesian | One pack (code `ms`, the ISO macrolanguage that includes Indonesian), labelled "Bahasa" in the switch. Each item has `where`: MY, ID or both. Indonesia-only items are voiced with `id-ID`, the rest with `ms-MY`. | The two share most idioms and proverbs. One pack serves anyone working with either, and the region tag shows which phrases belong to which country. |
| Phrase content | Idioms, proverbs, reactions and rare words. No textbook basics (hello, thank you, yes, no). Each item has a literal translation where there is one. | The owner: "the basic ones anyone can memorize and say". |
| Slack and desktop apps | Reach them through VB-CABLE, OBS Virtual Camera, the floating Pill, extension global shortcuts and Copy for chat. No Slack app or server in this handover. | Static hosting; see `docs/build/desktop-apps.md`. |
| Analytics | None. | "Nothing is uploaded" has to stay true. |
| Fonts | Sofia Sans (three widths), Noto Sans Arabic and Noto Sans SC, all self-hosted (SIL OFL). | No third-party requests. |
| Safety | Everything plays "Me only" until switched to "Live to call". Switching context always returns to "Me only". | Avoids an accidental airhorn in a board meeting. |
| Default finish | Cobalt. | Graphite and Putty are options. |
| Licence | MIT, unless the owner says otherwise before M1 goes live. | The landing page says "Free and open source". |
| Desktop app | Cue for Windows (M7, 2026-12-06): a Tauri 2 shell around the same web console in WebView2, Windows only. The console keeps the only engine; the shell adds the tray, Start with Windows, a low-level keyboard hook for global shortcuts with key-up, and an always-on-top Pill window. | Small, and WebView2 is Chromium, so the console runs unchanged. The spike passed every check, so Electron wasn't needed. |
| Desktop mic | VB-CABLE, installed by the user from vb-audio.com; Cue picks CABLE Input as its Call output. Not bundled. | Windows can't add a microphone without a signed kernel driver. VB-CABLE's redistribution terms aren't confirmed, so the download page links to VB-Audio. |
| Desktop installer | NSIS, per user (no admin rights), unsigned for now: SmartScreen warns on first run and `/download/` explains More info, then Run anyway. | A code-signing certificate costs money; the owner decides later (question 10). |
| Desktop updates | Once a day the app reads `desktop/version.json` from this site and says "Version x is out" in Settings and the tray. No auto-updater and no updater key. | The only network request the app makes, to the project's own site. |
| Call extension bridge | Bridge A, WebRTC loopback (decided in the M6 spike, 2026-12-02). The console tab keeps the only engine; a meeting page gets track-generator tracks fed by an `RTCPeerConnection` with no ICE servers, so they survive a console reload. Measured in a stand-in meeting page in Chromium: about 50 ms added to audio (10 ms Opus packets), 1280 × 720 video, back within 2 s of a console reload and 3 s of the console tab closing. | Bridge B would run a second engine in every meeting page; A needed no copy of the engine and met the latency target. |

## The owner decides (Claude Code asks when the milestone needs it)

| # | Question | Needed by | Default if no answer |
|---|---|---|---|
| 1 | Final product name | Before M2 (it appears on the installed app) | Keep "Cue" |
| 2 | Licence | Before M1 push | MIT |
| 3 | Speechify CLI command and the cloned voice | M3 start | Claude Code has access: it finds both itself and asks only if the clone is missing or ambiguous |
| 4 | Does the Speechify plan allow publishing generated audio in a public, free app? | Before M3 push | Answered 2026-12-02: yes, publish it |
| 5 | Approve the six samples in the cloned voice (accent included; Malay and Indonesian get one each) | M3 | Answered 2026-12-02: all six approved, with `simba-3.0` |
| 6 | A native speaker's review of each language pack (`"reviewed": true` once done) | Before announcing the phrase board | Ship with `reviewed: false`, nothing shown to users |
| 7 | Chrome Web Store and Edge Add-ons accounts and listings | M6 | Install from a GitHub release zip |
| 8 | Analytics on the landing page only (for example PostHog) | Any time | None |
| 9 | Move to tanziro.com hosting or list Cue in the tanziro.com tools index | Any time | Stay on GitHub Pages |
| 10 | A code-signing certificate for Cue for Windows (removes the SmartScreen warning) | Any time | Ship unsigned (answered 2026-12-06 for M7) |
