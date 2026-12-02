# Audio engine

Everything runs in one `AudioContext` in the console tab: `new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })`. 48 kHz is required by RNNoise. The engine is plain TypeScript in `src/engine/audio/`, with no UI imports; the UI talks to it through a small API and reads state from signals.

M2 needs sections 1 to 6, M3 needs section 7, and M4 needs sections 8 to 12.

## 1. Lifecycle

- Create the context on the first user gesture (pad press, key, or "Turn on mic"); browsers keep audio locked until then. Resume it if it gets suspended.
- Render the factory sounds lazily (section 5) after the context exists, using idle time, so the first pad press is instant.
- The floating window (Document PiP) runs no audio of its own. It renders UI that calls the engine in the opener tab.

## 2. Buses and routing

```
pad sources ──► padsCall  (pads allowed in calls) ─┐
pad sources ──► padsLocal (pads not allowed)  ─────┤
loop pads ────► music ─► duckGain ─────────────────┤
phrase sources ► phrases ──────────────────────────┤
bleep tone ───► bleep ─────────────────────────────┤
                                                   ▼
                    ┌───────── headphonesSum ─► limiter ─► ctx.destination (setSinkId: Headphones)
                    ├── liveGate (0 | 1) ─► callSum ─► limiter ─► callDest (MediaStreamAudioDestinationNode)
                    └───────── recSum ─► limiter ─► recDest (MediaStreamAudioDestinationNode)

mic ─► cleanUp ─► voiceFx ─► micCut (mute + bleep) ─┬─► monitorGain ─► headphonesSum
                  │                                 ├─► fxToCall (live ? 1 : 0) ─► callSum
                  └─► micCutClean ──────────────────┼─► cleanToCall (live ? 0 : 1) ─► callSum
                                                    └─► recSum
```

- `padsLocal` never connects to `liveGate`. Every other bus feeds all three sums.
- `liveGate`, `fxToCall` and `cleanToCall` ramp over 20 ms when the live switch changes. In Me only, the call hears your cleaned-up natural voice and nothing else. In Live, it hears your chosen voice plus pads, phrases and the bleep.
- Each output toggle in the Desk footer (Headphones, Recording, Call) is a gain at the start of its sum, ramped over 20 ms. The OBS toggle is not audio: it forwards triggers (see `camera-and-obs.md`).
- Limiters: `DynamicsCompressorNode` with threshold -1 dB, knee 0, ratio 20, attack 0.001 and release 0.05.

## 3. Outputs

- **Headphones**: `ctx.setSinkId(id)` (Chrome and Edge 110+). If it's unsupported, use the system default and hide the picker.
- **Call**: `callDest.stream` played by a hidden `<audio>` element with `setSinkId(callDeviceId)`. With VB-CABLE, pick "CABLE Input". In M6 the extension bridge takes `callDest.stream` directly.
- **Recording**: `recDest.stream` goes into `MediaRecorder` (section 12).
- Save device IDs per browser. If a saved device is missing, fall back to the default and show `Not set` in Settings.

## 4. Pads

Each pad stores `{ id, bank, slot, name, sourceId, mode, volume (0..100), allowInCalls, durationMs }`. The audio is a factory ID or a user blob in IndexedDB.

- Each trigger is a new `AudioBufferSourceNode` going through the pad gain (volume as `(v/100)^2`) to its bus.

| Mode | Behaviour |
|---|---|
| One-shot | Pressing again restarts it: fade the old instance out over 10 ms and start a new one. |
| Loop | `loop = true`. A tap starts it; a second tap stops it with a 40 ms fade. |
| Hold | Plays while held; on release it fades out over 30 ms. A factory hold sound (Drum roll) loops while held. |
| Toggle | Like one-shot, but a second tap stops it. |

- Loop-mode pads go to the `music` bus. Everything else goes to `padsCall` or `padsLocal`, depending on `allowInCalls`.
- Progress: record the start time and duration. A single `requestAnimationFrame` loop updates a `--remaining` CSS custom property (0 to 1) on each playing pad element, and stops when nothing is playing.
- Stop all sounds (Esc): fade every pad, loop and phrase over 40 ms.
- Polyphony: at most 24 live sources; the oldest one-shot stops first.
- User files: decode with `decodeAudioData`. Reject anything over 20 MB or 60 s with the pad-editor error. Downmix to mono and store the original file blob, not the decoded PCM.

## 5. Factory sounds

Synthesise each one in an `OfflineAudioContext` (48 kHz, mono) at startup, one function per sound in `src/engine/audio/factory/`. They are deliberately simple; users can replace any of them. Aim for a peak around -3 dBFS.

| Sound | Recipe |
|---|---|
| Intro | 3 s. Arpeggiated Cmaj9 from detuned saw and square, lowpass sweeping 400 Hz to 4 kHz, a soft kick at 0, 0.5 s fade at the end. |
| Outro | 3 s. The same voice, arpeggio descending, the filter closing, a long fade. |
| Ad break | Two-tone chime, E5 then C5: sine plus 2nd and 3rd harmonics, each decaying over 1 s. |
| Stinger | 0.8 s. A brassy hit: stacked saws through a lowpass with a fast envelope, plus a noise splash highpassed at 5 kHz. |
| Applause | 3 s. About 400 claps at random times: noise bursts bandpassed 1.2 to 2.5 kHz with 15 ms decay and random gain, under an envelope that swells and then fades. |
| Rimshot | "Ba-dum-tss": two toms (sine 180 Hz dropping to 90 Hz, 200 ms) at 0 and 0.18 s, then a cymbal (noise highpassed at 6 kHz, 0.9 s decay) at 0.42 s. |
| Airhorn | Three saws at 466, 554 and 698 Hz, slightly detuned, through soft clipping and a bandpass at 1.2 kHz. Three blasts: 0.35 s, 0.35 s, 0.9 s. |
| Crickets | 3 s. 4.5 kHz sine pulsed at 30 Hz in groups of three chirps every 0.8 s, with a second, quieter cricket offset in time. |
| Ta-da | A 0.15 s major-chord stab, then a 1.2 s sustained major chord, brassy saw with a lowpass envelope. |
| Womp womp | Four descending notes (D4, C♯4, C4, then a long B3 with vibrato), saw through a lowpass with a wah envelope on each note. |
| Drum roll | A 2 s loopable buffer of snare hits (noise plus a 200 Hz body) at 18 per second, with a slight random variation in level. |
| Record scratch | 0.6 s. Noise plus a saw with a back-and-forth pitch sweep, bandpassed. |
| Lo-fi bed | 12 s seamless loop at 80 BPM: soft kick, noise snare, hats, sine-plus-tremolo electric piano (Fmaj7, Em7, Dm7, Cmaj7), a lowpass at 3 kHz and faint vinyl crackle. |
| Tension | 8 s loop: a 55 Hz sine and detuned low saws, a slow filter LFO and a soft pulse each second. |
| Hold music | 8 s loop at 120 BPM: a simple C-major music-box melody (triangle with short decay) over sine pads. |

Seamless loops: render one extra bar and crossfade its tail into the head, or render an exact bar length with the reverb tails folded back in.

## 6. Bleep tone, persistence

- Bleep tone: a 1 kHz sine at -14 dBFS on the `bleep` bus, gated with 5 ms ramps while the key is held. From M4 the bleep also cuts the mic (section 11).
- Persistence: settings and pad metadata go in `localStorage` (one versioned JSON object, `cue.v1`). User audio blobs go in IndexedDB (database `cue`, store `sounds`). Write a 40-line wrapper rather than adding a dependency.

## 7. Phrases (M3)

- Load `public/phrases/index.json` (which IDs have audio) and the language pack JSON (bundled at build time from `content/phrases/`).
- When a language is opened, fetch its 32 MP3s with a concurrency of 4, decode them, then:
  - Trim leading and trailing silence below -50 dBFS, keeping 30 ms either side.
  - Normalise to an RMS of -20 dBFS with a peak ceiling of -1 dBFS (a single gain per clip).
  - Keep the `AudioBuffer`s in memory per language.
- Playback: one phrase at a time on the `phrases` bus. A new phrase fades the previous one out over 20 ms. The progress bar uses the same rAF loop as pads.
- Offline: the service worker caches `phrases/**` at runtime (cache-first, cache name `phrases-v1`). The app shell and packs are precached.
- Arabic is preloaded at idle time after the app opens, because it is the default language.

## 8. Microphone input (M4)

- `getUserMedia({ audio: { deviceId, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })`. The browser's own processing is off because the Clean-up chain replaces it.
- **Gain** knob (0 to 100) maps linearly from -12 dB to +24 dB. The default readout is 33, which is 0 dB.
- **Meter**: an AudioWorklet computes RMS and peak every 20 ms and posts them to the UI. The display maps -60 to 0 dBFS onto 0 to 1, with instant attack and a 300 ms release. "Too loud" rule: see `system.md`.
- **Monitor** knob (0 to 100): level of your own processed voice in the headphones, from silent to 0 dB, default 0. The first time it goes above 0, show the hint `Monitor sends your voice to your headphones. Use headphones to avoid echo.` under the knobs for 5 s.

## 9. Clean-up chain (M4)

`gain` → `highpass` (BiquadFilter, 80 Hz, Q 0.7) → `rnnoise` (dry/wet) → `compressor` → `limiter`.

The knob (0 to 100) drives the whole chain:

| Knob | High-pass | RNNoise wet | Compressor |
|---|---|---|---|
| 0 | Bypassed | 0% | Bypassed |
| 1 to 40 | On | 0 to 100%, rising linearly | Threshold -18 dB, ratio 2 |
| 41 to 100 | On | 100% | Threshold -18 down to -28 dB, ratio 2 up to 4, makeup gain up to +6 dB |

Compressor attack is 5 ms and release 120 ms throughout.

RNNoise: use `@sapphi-red/web-noise-suppressor` (it bundles RNNoise as WASM with an AudioWorklet). Check its licence at install time. If it doesn't fit, use `@jitsi/rnnoise-wasm` with your own worklet that frames the audio into 480-sample blocks.

## 10. Voices (M4)

All six chains stay built. Switching crossfades between them over 30 ms. Each chain ends with a gain to match loudness to Natural (±1 dB).

| Voice | Chain |
|---|---|
| Natural | Passthrough |
| Deep | Pitch shift -4 semitones |
| Bright | Pitch shift +4 semitones |
| Robot | Ring modulation with a 45 Hz sine, mixed 70/30 with a 10 ms comb filter, then a light high-pass |
| Radio | High-pass 400 Hz, low-pass 3 kHz, a +6 dB peak at 1.5 kHz, soft clipping (`WaveShaperNode`), then level makeup |
| Cave | `ConvolverNode` with a synthesised impulse response (stereo noise × exponential decay over 2.8 s, 30 ms pre-delay), 35% wet |

Pitch shift: write a two-read-head delay-line shifter in an AudioWorklet. Use a 50 ms window and crossfade the two heads with a Hann curve; ratio = 2^(semitones/12). Don't use Rubber Band (GPL) or SoundTouch (LGPL).

Tap or hold, on the voice keys and Alt+1 to 6: on key-down, switch to the voice. On key-up, if the key was held for more than 250 ms, switch back to the previous voice ("borrow"); otherwise keep it ("tap").

## 11. Ducking, mute and bleep on the mic (M4)

- Ducking (on when "Duck music" is on): the meter worklet's RMS drives the `duckGain` on the music bus. Above -40 dBFS, ramp to -14 dB (`setTargetAtTime`, time constant 0.06 s). After 200 ms below the threshold, ramp back (time constant 0.5 s).
- Mute (M): `micCut` and `micCutClean` go to 0 with a 10 ms ramp. This affects every output, including the monitor.
- Bleep (Space): while held, `micCut` and `micCutClean` go to 0 (5 ms ramps) and the tone plays. The tone always goes to the headphones, and to the call only when Live. The mic is cut everywhere, in Me only too, because cutting is the safe direction.

## 12. Recorder (M4)

- `MediaRecorder(recDest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 128000 })`, with chunks every 1 s held in memory.
- Stop: build a Blob. Save it with `showSaveFilePicker({ suggestedName: 'Cue 2026-12-02 14.30.webm' })`. Fall back to a download link where that API doesn't exist.
- While recording: the Record key is On, the timer runs (UI/Readout, `HH:MM:SS`, tabular numbers), and `beforeunload` warns if the tab is closed.
- What's recorded is your processed voice plus everything that went to the recording sum, whether you are Live or not. The recording is your show.

## Tests (vitest)

Unit-test the pure parts:
- knob mappings (gain, Clean-up, monitor)
- the tap-or-hold timing logic
- pad mode state machines
- phrase trimming and normalising on synthetic buffers
- the live-switch gain matrix: given switch, toggles and `allowInCalls`, which buses reach which output.
