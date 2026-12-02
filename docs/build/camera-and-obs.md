# Camera, moments and OBS (M5)

## Camera pipeline

1. **Capture**: `getUserMedia({ video: { deviceId, width: 1280, height: 720, frameRate: 30 } })`.
2. **Frames**: use `MediaStreamTrackProcessor` where available (Chrome and Edge). Otherwise draw a `<video>` into the compositor on each `requestVideoFrameCallback`.
3. **Segmentation**: MediaPipe Tasks Vision `ImageSegmenter` with the selfie segmenter model, running in a Worker with the GPU delegate (Apache-2.0).
   - Self-host the WASM and model files under `public/models/`; never load them from a CDN.
   - Run it only when the look is Blur or Backdrop.
   - Feather the mask edge with a 3 px blur.
4. **Compositor**: a WebGL2 canvas at 1280 × 720. The look is applied first, then moments are drawn on top.
5. **Output**: `canvas.captureStream(30)` feeds the Desk preview and, in M6, the extension's Cue Camera.

If frames take longer than 40 ms for 2 s, run segmentation on every other frame and reuse the last mask. Don't announce it.

## Looks

One look at a time, saved per context.

| Look | What it does |
|---|---|
| Natural | No processing |
| Soft light | Exposure +0.15, contrast -0.05, warmth +0.04 and a 15% soft-glow mix. If a mask is available, weight the effect toward the person. |
| Blur | Background Gaussian blur, radius about 12 px, computed at half resolution, mixed in by the mask |
| Backdrop | Background replaced with the current finish's `--chassis-base`. A user image can come later. |

## Moments

Drawn into the camera output. Sizes below are for the 1280 × 720 output; scale them with the frame. Load the fonts with `document.fonts.load` before the first draw.

- **Name tag**: the Name tag component scaled for video.
  - Card: `--page-paper-raised`, radius 14, padding 12 × 20.
  - Name: Sofia Sans Semi Condensed 600, 26 px. Role: 500, 18 px, `--page-ink-soft`.
  - Position: 32 px from the left and bottom.
  - Name and role are edited in Settings, under "Name tag", with the default `Your name` and an empty role.
- **Be right back**: replaces the camera picture entirely.
  - Background `--chassis-base`. The Wordmark (chassis off) sits 48 px from the top-left.
  - `Back in a moment` in Sofia Sans Condensed 800, 72 px, `--chassis-ink`, left-aligned and vertically centred. The name tag name sits below it in Sofia Sans 400, 28 px, `--chassis-ink-soft`.
  - While it is on, the mic is muted. Turning it off restores the mic's previous state.
- **5-minute timer**: a chip 32 px from the top-right.
  - Chip: `--page-paper-raised`, radius 12, padding 8 × 16.
  - Shows `4:59` in Sofia Sans Semi Condensed 600, 32 px, tabular numbers.
  - At 0:00 it shows `Time` for 10 s, then turns itself off.
- **Confetti**: a 2.5 s burst of 120 small rectangles from the top edge, with gravity and fade, in `--chassis-base`, `--chassis-ink-soft`, `--key-base` and `--page-ink`. Never red. With reduced motion, show the name tag for 1 s instead.

## OBS

The OBS link has three parts: connection, an OBS pad bank, and a browser-source overlay.

### Connection

- Library: `obs-websocket-js` (v5 protocol).
- Settings field "OBS": address (default `ws://127.0.0.1:4455`), password, and a `Connect` key that reads `Connected` when it succeeds.
- Under the field: `In OBS, turn on Tools > WebSocket Server Settings. Your browser may ask to allow access to devices on your local network; allow it so Cue can reach OBS.`
- Reconnect with backoff (2, 5, 10, 30 s). Only show the state in Settings; never interrupt.

### OBS bank

When OBS is connected, the Banks control gains a fourth segment, `OBS`.

- Its pads are the scenes from `GetSceneList`, up to 14. Each pad's label is the scene name. The current program scene shows On (Looping style) and clicking a pad switches scene.
- Then two fixed pads: `Record`, which toggles `StartRecord`/`StopRecord` and shows On while recording, and `Save replay` (`SaveReplayBuffer`), which is disabled if the replay buffer isn't active.
- There is deliberately no "start stream" pad.

### Overlay view: `/app/obs/`

A browser-source page, 1920 × 1080, with a transparent background.

- It reads its connection from the URL hash (`#ws=...&pw=...`), never from storage, because OBS's browser has its own profile. Settings has a key `Copy browser source URL` that builds this URL.
- The console sends triggers with `BroadcastCustomEvent`: `{ app: 'cue', v: 1, type: 'pad' | 'phrase' | 'moment' | 'stop', id, lang?, on? }`. It sends them only while the OBS output toggle is on.
- The overlay listens for `CustomEvent`:
  - It plays factory pads and phrases itself, so the audio lands in OBS's mix (tick "Control audio via OBS" on the browser source).
  - It draws the moments (name tag, be-right-back card, timer, confetti) at 1920 × 1080 with the same renderers as the camera compositor.
- Sounds the user added in the console aren't available inside OBS. Help text in Settings: `Sounds you added yourself reach OBS through your browser’s audio. On Windows, add an Application Audio Capture source for Chrome or Edge.`
