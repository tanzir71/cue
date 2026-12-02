# Store listings: Chrome Web Store and Edge Add-ons (prepared for the owner)

The owner creates both listings (decision 7). Until they're live, people install from the zip on the GitHub release, as `/install/` explains. Everything below is ready to paste.

## Package

- Upload `release/cue-extension-<version>.zip`, built with `npm run extension`. It's the same file as the one attached to the GitHub release.
- The build talks to the live console at `https://tanzir71.github.io/cue/app/`. If the site moves (decision 9), rebuild it first. The console URL comes from `src/brand.ts`.

## Listing text

- **Name:** Cue
- **Single purpose:** Adds Cue Camera and Cue Mic to browser meeting apps so you can use the Cue console in calls.
- **Short description:** the same sentence.
- **Category:** Communication.
- **Language:** English.
- **Privacy policy:** https://tanzir71.github.io/cue/privacy/
- **Homepage:** https://tanzir71.github.io/cue/
- **Support:** https://github.com/tanzir71/cue/issues

## Permission justifications

| Permission | Why |
|---|---|
| Host access to `meet.google.com`, `teams.microsoft.com`, `teams.live.com`, `app.zoom.us`, `*.zoom.us/wc/` and `app.slack.com` | On these meeting sites only, the extension adds Cue Camera and Cue Mic to the device list. When you pick one, it connects it to the Cue console tab. It doesn't read or change anything else on the page. |
| Content script on `https://tanzir71.github.io/cue/app/*` | Lets the Cue console tab hand its call mix and camera output to the meeting. The two tabs connect over a WebRTC link on this computer that never leaves it. |
| Keyboard shortcuts (`commands`, global) | Lets Ctrl+Shift+1 to 4 and the optional shortcuts play pads, bleep, mute or switch Live while another app (Slack, Zoom) has focus. |

The extension asks for no other permissions and runs no remote code. Every script is in the package. It doesn't collect, store or send any data. Audio and video go from the console tab to the meeting tab on the same computer.

## Data disclosure (Chrome Web Store "Privacy practices" tab)

- It collects no user data in any category.
- It doesn't sell or transfer data to third parties.
- It doesn't use data for purposes unrelated to the single purpose.
- It doesn't use data for creditworthiness or lending.

## Screenshots (1280 × 800)

`npm run shots` writes these to `.shots/`:

- `store-deck.png`: the Deck.
- `store-desk.png`: the Desk with the camera column.

Two more are worth taking by hand once the extension is installed. One is the toolbar popup (the Pill with the Me only / Live switch). The other is a meeting's device menu with Cue Camera and Cue Mic in it. Crop each to 1280 × 800.

## After listing

1. In `src/site.config.ts`, set `storeUrl` to the Chrome Web Store page and `extensionReady: true`. "Add to Chrome" then links to the store instead of `/install/`.
2. Push. The landing page updates on deploy.
