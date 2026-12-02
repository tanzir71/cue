# Call extension: Cue Camera and Cue Mic (M6)

**Goal:** in Google Meet, Microsoft Teams (web), Zoom (web client) and Slack huddles in the browser, the device pickers list "Cue Camera" and "Cue Mic". Picking them sends the console's camera output and call mix into the meeting. There's no driver and no admin rights.

This is the riskiest milestone. Meeting apps change their code often, and a browser can't register a system-wide device. Snap's "Snapchat Camera for Chrome" proves the approach works.

## How it works

A content script runs in the page's MAIN world at `document_start` on the meeting sites and wraps three things:

- `navigator.mediaDevices.enumerateDevices()` returns the real devices plus:
  - `{ kind: 'videoinput', deviceId: 'cue-camera', label: 'Cue Camera', groupId: 'cue' }`
  - `{ kind: 'audioinput', deviceId: 'cue-mic', label: 'Cue Mic', groupId: 'cue' }`
- `navigator.mediaDevices.getUserMedia(constraints)`: if the requested `deviceId` (exact or ideal) is a Cue device, return a stream from the bridge for that kind. Combine it with real tracks if the page asked for the other kind from a real device.
- `devicechange` events fire when the console connects or disconnects, so pickers refresh.

Keep the patch small and feature-detected. Never break the page if the bridge isn't there: return the real device and log once.

## The bridge (decide in the spike)

**A. WebRTC loopback (try first).** The console tab keeps the only engine. When the meeting page wants a Cue device, the extension service worker relays signalling between the page and the console tab over `chrome.runtime` ports. An `RTCPeerConnection` pair then carries `callDest.stream`'s audio track and the camera `captureStream` track. Only host candidates are used, and there is no network.
- If no console tab is open, open `/app/` pinned and wait up to 10 s.
- Measure added latency. The target is under 80 ms for audio.

**B. Engine in the page (fallback).** The extension bundles the audio and camera engine and runs it inside the meeting page. Factory sounds and phrases come from the extension package; user sounds are copied from extension storage. The popup and the floating Deck send control messages. This is more work and uses more of the page's CPU, but it doesn't depend on a second tab.

The spike (1 to 2 days) proves one of these end to end in Google Meet: a second participant hears the voice and sees the camera. Report the result to the owner before building the rest.

## Package

- Manifest V3, its own Vite build in `extension/`, sharing `src/engine/` and `src/ui/`.
- `host_permissions` only for the meeting sites:
  - `https://meet.google.com/*`
  - `https://teams.microsoft.com/*`
  - `https://teams.live.com/*`
  - `https://app.zoom.us/*`
  - `https://*.zoom.us/wc/*`
  - `https://app.slack.com/*`
- No `<all_urls>`, and no remote code. Bundle the WASM and models, and allow `'wasm-unsafe-eval'` in the extension CSP.
- Popup: the Pill, with the Me only / Live switch. A side panel is optional.
- Global shortcuts: `commands` with `"global": true`, mapped as in `docs/build/desktop-apps.md` (layer 3). Only four can have suggested keys (Ctrl+Shift+1 to 4); `/install/` explains how to set the others.
- Icons from the favicon spec.

## Release

1. Zip the extension and attach it to a GitHub release, named `cue-extension-<version>.zip`.
2. Publish `/install/` with load-unpacked steps for Chrome and Edge. Show "Add to Chrome" on the landing page, linking to `/install/`.
3. The owner creates the Chrome Web Store and Edge Add-ons listings. Prepare these for them:
   - Single-purpose statement: `Adds Cue Camera and Cue Mic to browser meeting apps so you can use the Cue console in calls.`
   - A justification for each permission.
   - The privacy policy URL (`/privacy/`).
   - Screenshots from the shots script.
4. Once listed, flip `extensionReady` and point "Add to Chrome" at the store page.

## Test matrix (each with a second participant on another device)

| App | Checks |
|---|---|
| Google Meet | Device lists, camera look, name tag, voice, pads when Live, bleep |
| Teams (web, work and personal) | Same |
| Zoom web client | Same |
| Slack huddle in the browser | Same |
| Slack desktop huddle (VB-CABLE) | Ctrl+Shift+1 to 4 fire pads while Slack has focus; Ctrl+Shift+9 switches Live |
| All | Console tab closed (it opens), console reloaded (the stream recovers within 5 s), switching back to a real device |
