# Handover: Cue creator console

Prepared 2 Dec 2026 for Claude Code. Owner: Tanzir (tanziro.com). This folder (`C:\Users\tanzir\Desktop\prism`) becomes the Git repository.

## To start

Open Claude Code in this folder and say:

> Read HANDOVER.md and start milestone M0.

Claude Code reads `CLAUDE.md` on its own. After each milestone it pushes, waits for GitHub Pages to deploy, checks the live site and reports back.

## What Cue is

A small console that brings the playful part of a hardware podcast mixer (pads, bleep, voice tricks, jingles) into the browser. It is handy enough to keep open in a work call.

- **Pill** (596 × 68): floats over other windows. Mute, bleep, four pads, level.
- **Deck** (372 wide): sixteen pads or the phrase board, the mic row and the live switch.
- **Desk** (1200 × 760): the whole desk, with microphone, voices, pads or phrases, camera looks and moments, recording and outputs.
- **Phrase board**: idioms, proverbs, reactions and rare words in Arabic, French, Spanish, Chinese, and Malay and Indonesian, with no textbook basics. Each key shows the native text, how to say it and the meaning in English; the tooltip adds the literal translation. Every phrase is spoken in the owner's own cloned voice, generated with the owner's Speechify CLI.
- **Contexts**: Stand-up, Client call, Podcast and Stream remember their own setup.
- **Safe by default**: everything plays to "Me only" (your headphones) until you switch to "Live to call".

How it reaches other apps, without installing a driver:

| Where | How | Milestone |
|---|---|---|
| Recording on this computer | Built-in recorder | M4 |
| Desktop Zoom, Teams, Discord | Call output device set to VB-CABLE; the call app uses "CABLE Output" as its mic | M2 (pads), M4 (voice) |
| OBS | Browser source plus OBS WebSocket | M5 |
| Meet, Teams, Zoom and Slack huddles in a browser | Chrome/Edge extension adds "Cue Camera" and "Cue Mic" | M6 |
| Slack, Zoom and Teams desktop apps | VB-CABLE for voice, OBS Virtual Camera for video, the Pill floating on top, and global Ctrl+Shift shortcuts from the extension | M4, M5, M6 |
| Slack, Zoom and Teams desktop apps, without Chrome | Cue for Windows: a tray app that sends the call mix to VB-CABLE by itself, global shortcuts with hold-to-bleep, the Pill always on top | M7 |
| Slack messages | Copy for chat (phrase, romanisation, meaning, literal) or drag a phrase key in as an audio clip | M3 |

## Milestones at a glance

Each milestone ends live on `https://tanzir71.github.io/cue/` (the URL changes if the repo name does).

| | Milestone | What visitors can do afterwards | Owner input needed |
|---|---|---|---|
| M0 | Repo, scaffold, deploy pipeline | See a placeholder page | `gh` signed in |
| M1 | Landing page | Read the full landing page on desktop and mobile | None |
| M2 | Sound pads: Pill and Deck | Play pads, use the bleep key, float the Pill, install as an app, send pads to a call through VB-CABLE | None |
| M3 | Phrase board | Play idioms, proverbs and rare words in Arabic, French, Spanish, Chinese, and Malay and Indonesian, in the owner's voice; copy them into Slack | Approve six samples in your cloned voice |
| M4 | Microphone and voice | Clean up their mic, use voices, bleep their mic, duck music, record | None |
| M5 | Desk, camera and OBS | Use the full Desk, camera looks and moments, OBS overlay and scene pads | None |
| M6 | Call extension | Add Cue Camera and Cue Mic to Meet, Teams, Zoom and Slack in the browser; fire pads with Ctrl+Shift shortcuts while Slack or Zoom has focus | Chrome Web Store listing (owner submits) |
| M7 | Cue for Windows, sound | Install Cue from `/download/`; Slack, Zoom and Teams on the desktop hear it through VB-CABLE; shortcuts and the Pill work while the call app is in front | A desktop huddle with a second person (owner) |
| M8 | Cue Camera on Windows (planned) | Pick Cue Camera in any desktop call app | Its own plan |

Details, tasks and checks: `docs/milestones.md`.

## Package contents

| Path | What it is |
|---|---|
| `CLAUDE.md` | Rules and the milestone loop for Claude Code |
| `docs/milestones.md` | M0 to M8, each with tasks, gates and a live check |
| `docs/decisions.md` | Decisions already made, and the ones the owner still has to make |
| `docs/design/system.md` | Tokens, type, fonts, every component and its states |
| `docs/design/tokens.css` | The tokens as CSS, with the three finishes |
| `docs/design/landing.md` | Landing page, section by section, with exact copy |
| `docs/design/console.md` | Pill, Deck, Desk, phrase board, pad editor, keyboard map, behaviour |
| `docs/design/figma-nodes.md` | Figma node IDs for every frame and component |
| `docs/design/reference/` | PNG exports of every designed frame |
| `docs/build/audio-engine.md` | Web Audio graph, pads, bleep, voices, clean-up, ducking, outputs, recording |
| `docs/build/camera-and-obs.md` | Camera looks, moments, OBS overlay and WebSocket control |
| `docs/build/extension.md` | The Chrome/Edge call extension |
| `docs/build/desktop-apps.md` | How Cue works with Slack and other desktop apps, in five layers |
| `desktop/` | Cue for Windows: the Tauri shell (`src-tauri/`) and the Pill window; `npm run desktop` builds the installer |
| `docs/build/deploy.md` | Repo creation, GitHub Pages workflow, project layout |
| `docs/phrases/README.md` | Phrase board content model and voice generation with the Speechify CLI |
| `content/phrases/*.json` | 160 idioms, proverbs, reactions and rare words: 5 packs × 4 categories × 8. Malay and Indonesian share one pack, and each item says where it's used |
| `content/phrases/voices.config.json` | Speechify CLI template; every language set to the owner's cloned voice (`@cloned`) |
| `scripts/voices/generate.mjs` | Voice generator (tested against a stand-in CLI) |

## Not designed yet

Build these from existing components and tokens, no new styles: the mobile landing layout (rules in `landing.md`), the settings view, the first-run and permission flow, empty and error states, the wordmark menu, and the be-right-back, timer and confetti moments as they appear on camera. Each milestone says which of these it needs.
