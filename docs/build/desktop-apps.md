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

## Layer 5: Cue for Windows (M7)

A Windows tray app (Tauri 2, `desktop/src-tauri/`) that hosts the same console in WebView2. Download it from `/download/`.

- **Sound into call apps.** The console plays its call mix into VB-CABLE's "CABLE Input"; Slack, Zoom and Teams use "CABLE Output" as their microphone. Cue picks CABLE Input as the Call output when none is set, and "System default" never opens CABLE Output as Cue's own mic, so the call can't hear itself. VB-CABLE is installed by the user (free, from vb-audio.com); its redistribution terms aren't confirmed, so it isn't bundled.
- **Global shortcuts with key-up.** A low-level keyboard hook (`hotkeys.rs`) takes Ctrl+Shift+0 to 9 while any app is in front and swallows them. Ctrl+Shift+5 bleeps for as long as it's held (letting go of Ctrl or Shift ends it too). The others match the extension's shortcuts; Ctrl+Shift+0 shows or hides the Pill.
- **The Pill on top.** A frameless, always-on-top window with the Pill and the Me only / Live switch (`desktop/pill.html`), a remote like the extension's popup. Drag it by anything that isn't a key.
- **The tray.** Show Cue, Pill on top, Live to call, Start with Windows and Quit. Closing a window hides it; sound and shortcuts carry on. Start with Windows starts Cue hidden in the tray, with the mic back on if it was on.
- **How it talks.** Shortcuts, tray entries and the Pill window send `cue:to-console` events; the console checks them with the extension's reader (`readToConsole`) and accepts only shortcuts, Pill keys and the state watch, then answers with its state on `cue:from-console`. Only the app's own pages load in its windows; links open in the default browser; mic and camera are allowed for the console window alone. Responses are sent `no-store`, so an update never opens last version's files.
- **Updates.** Once a day the app reads `desktop/version.json` from the site and says when a newer version is out. No auto-updater.
- **Testing it.** Synthetic key presses (SendInput) don't reach the keyboard hook while Cue's own window is in front; put another window in front first, as Slack would be. Real keys aren't affected. `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333` lets Playwright drive the app over CDP; repeat the app's own switches (in `main.rs`) in that variable.

Next, **Cue Camera** (M8): a system-wide virtual camera through the Windows 11 Media Foundation virtual camera API, with a one-time admin step to register the media source. Windows 10 would need a DirectShow filter.
