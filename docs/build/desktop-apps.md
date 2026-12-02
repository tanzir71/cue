# Desktop apps: Slack, Zoom, Teams, Discord

The owner wants Cue to be handy in desktop apps like Slack, not only in browser calls. This is how it gets there, in layers. Each layer works without the ones after it.

## What a web app can and can't do on the desktop

| Can do | Can't do |
|---|---|
| Float a small window above every app (Document Picture-in-Picture stays on top system-wide) | Register a system microphone or camera on its own |
| Play to any output device (`setSinkId`), including a virtual cable | Hear key presses while another app has focus, unless the extension is installed |
| With the extension: global shortcuts that fire while Chrome isn't focused. Chrome allows "global" commands; suggested keys are limited to Ctrl+Shift+0–9, and users can assign more at `chrome://extensions/shortcuts`. | Read or post in Slack without a Slack app and a server |

## Layer 1: your voice and sounds in a Slack huddle (M2 and M4, no extra code)

1. In Cue, Settings → Call: "CABLE Input (VB-Audio Virtual Cable)".
2. In Slack, Preferences → Audio & video → Microphone: "CABLE Output".
3. Slack now hears your cleaned-up voice all the time, and pads, phrases, voices and the bleep when Cue is Live. Your headphones stay on the Headphones output, so you hear everything as usual.
4. The Pill floats over Slack (Float in the wordmark menu), so pads are one click away during a huddle.

Notes for the help text and the M4 live check:
- Call apps' own noise suppression can chop pads and music. If pads sound broken up, turn the app's noise suppression down or off and let Cue's Clean-up do that job.
- The same steps work for desktop Zoom, Teams, Discord and Google Meet in another browser.

## Layer 2: your camera in a Slack huddle (M5)

- OBS route: add the webcam and the Cue overlay (`/app/obs/`) as sources in an OBS scene, start OBS Virtual Camera, and pick "OBS Virtual Camera" in Slack.
- Moments (name tag, be right back, timer, confetti) come through the overlay. Looks (blur, backdrop) come from OBS's own filters on this route; Cue's looks reach desktop apps only through the native helper (layer 5).

## Layer 3: control while Slack has focus (M6, extension)

Global commands in the extension's manifest (`"global": true`). Chrome only lets four of them have a suggested key; the install page tells people how to set the rest at `chrome://extensions/shortcuts`.

| Shortcut | Action | Suggested key? |
|---|---|---|
| Ctrl+Shift+1 to 4 | Pads 1 to 4, or phrases 1 to 4 when the Phrases board is open | Yes (four) |
| Ctrl+Shift+5 | Bleep for 1 s (global commands have no key-up, so hold-to-bleep can't work here) | Set by the user |
| Ctrl+Shift+6 | Stop all sounds | Set by the user |
| Ctrl+Shift+7 | Mute or unmute | Set by the user |
| Ctrl+Shift+8 | Next phrase category | Set by the user |
| Ctrl+Shift+9 | Me only / Live to call | Set by the user |
| Ctrl+Shift+0 | Show or hide the floating Pill | Set by the user |

Flow:
1. `chrome.commands.onCommand` fires in the service worker.
2. The service worker sends a port message to the console tab, which must be open; pinning it is suggested.
3. The engine acts, and the result goes to Slack through layer 1.

If no console tab is open, open `/app/` pinned and show the Pill.

The same extension adds Slack in the browser (`https://app.slack.com/*`) to the Cue Camera and Cue Mic device patch, so huddles in Chrome get both devices directly. Test this in M6 alongside Meet, Teams and Zoom.

## Layer 4: phrases in Slack messages (M3, small)

- **Copy for chat** (phrase menu) puts this text on the clipboard:

  ```
  على راسي ('ala rasi): With pleasure. Literally "on my head".
  ```

  Paste it into any Slack message. Formatting stays plain text, so it reads the same in every chat app.
- **Drag a key into Slack** to send the clip as an audio file. Chrome supports dragging a file out of a page with the `DownloadURL` drag type. Test it with Slack desktop on Windows; if the drop doesn't work there, Save clip and drag the file in from the Downloads bar.
- **Save clip** downloads the MP3.

Later, not in this handover: a Slack app with a `/cue` command that posts a phrase card with its clip, and setting your Slack status to "Be right back" when that moment is on. Both need a Slack app and a small server for OAuth and posting, which a static GitHub Pages site can't host. Revisit if the owner adds a backend.

## Layer 5, later: the native helper (after M6)

A small Windows tray app (Tauri) that hosts the same web console in WebView2:
- **Cue Camera**: a system-wide virtual camera through the Windows 11 Media Foundation virtual camera API. It needs a one-time admin step to register the media source. Windows 10 would need a DirectShow filter.
- **Cue Mic**: install the standard VB-CABLE package with the app. VB-Audio allows bundling it unmodified with credit to vb-cable.com. The device name stays "CABLE Output".
- True global hotkeys, including hold-to-bleep, without Chrome.
- Starts at login, and lives in the tray as the Pill.
- Needs a code-signing certificate. Rough effort: 6 to 12 weeks for Windows alone. Start only if M2 to M6 show people using Cue in desktop apps.
