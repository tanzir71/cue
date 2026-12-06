// The console app (/app/).
import { computed, effect } from '@preact/signals';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import '../styles/app.css';
import * as engine from '../engine/audio/engine';
import { prerender } from '../engine/audio/factory';
import { configureMic, setCleanup, setDuck, setMicGain, setMonitor, setVoice } from '../engine/audio/mic';
import { loadIndex, loadLang } from '../engine/audio/phrases';
import { cameraState, configureCamera, setLook, startCamera, stopCamera } from '../engine/video/camera';
import { hexToRgb, loadMomentFonts, readColors, type MomentColors } from '../engine/video/moments';
import { site } from '../site.config';
import { installPrompt, live, muted, prefs, saved, size } from '../state/store';
import { micOn } from './actions';
import { App } from './App';
import { bridgeVideo, startBridge } from './bridge';
import { board } from './data';
import { watchDevices } from './devices';
import { attachKeyboard } from './keyboard';
import { momentsFrame } from './moments';
import { startObsLink } from './obsLink';

render(<App />, document.getElementById('app')!);
attachKeyboard(document);

effect(() => engine.setLive(live.value));

// The mic chain follows the saved knobs, voice and Duck music.
configureMic({ gain: saved.value.gain, cleanup: prefs.value.cleanup, monitor: saved.value.monitor, voice: prefs.value.voice, duck: saved.value.duck });
effect(() => setMicGain(saved.value.gain));
effect(() => setMonitor(saved.value.monitor));
effect(() => setCleanup(prefs.value.cleanup));
effect(() => setVoice(prefs.value.voice));
effect(() => setDuck(saved.value.duck));
effect(() => {
  const m = muted.value;
  if (m || engine.started()) engine.setMuted(m);
});

// If the mic was on last time and the browser still allows it, it comes back with the first press
// (audio can only start from a press or a key).
async function resumeMic() {
  if (!saved.value.micOn || !site.micReady) return;
  // Cue for Windows may start sound by itself (it often starts hidden, with Windows).
  if (__DESKTOP__) return void micOn();
  try {
    const p = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (p?.state !== 'granted') return;
  } catch {
    return;
  }
  const go = () => {
    removeEventListener('pointerdown', go, true);
    removeEventListener('keydown', go, true);
    void micOn();
  };
  addEventListener('pointerdown', go, true);
  addEventListener('keydown', go, true);
}
void resumeMic();
// The output toggles live in the Desk footer; in the Pill and the Deck every output is on.
effect(() => {
  const o = prefs.value.outputs;
  const desk = size.value === 'desk';
  engine.setOutput('headphones', !desk || o.headphones);
  engine.setOutput('recording', !desk || o.recording);
  engine.setOutput('call', !desk || o.call);
});
effect(() => {
  const d = saved.value.devices;
  void engine.setSinks({ headphones: d.headphones, call: d.call });
});

// The phrase board loads the language on screen.
effect(() => {
  if (board.value === 'phrases') void loadLang(prefs.value.lang);
});

// The camera (the Desk): moments and colours follow the finish; the look follows the context.
if (site.deskReady) {
  const finish = computed(() => saved.value.finish);
  const wantCamera = computed(() => saved.value.cameraOn);
  let colors: MomentColors = readColors(document, finish.value);
  let backdrop = hexToRgb(colors.chassisBase);
  effect(() => {
    colors = readColors(document, finish.value);
    backdrop = hexToRgb(colors.chassisBase);
  });
  configureCamera({ moments: momentsFrame, colors: () => colors, backdrop: () => backdrop });
  void loadMomentFonts();
  effect(() => setLook(prefs.value.look));
  // The camera runs while the Desk is on screen, or while a meeting uses Cue Camera (the call
  // extension). If it was on last time and the browser still allows it, it comes back by itself
  // (a camera needs no press, unlike audio). A meeting picking Cue Camera turns it on once.
  let meetingBefore = false;
  effect(() => {
    const desk = size.value === 'desk';
    const meeting = bridgeVideo.value > 0;
    const want = wantCamera.value;
    const picked = meeting && !meetingBefore;
    meetingBefore = meeting;
    if (!desk && !meeting) {
      if (cameraState.peek() !== 'off') stopCamera();
      return;
    }
    if ((want || picked) && cameraState.peek() === 'off') void resumeCamera();
  });
  startObsLink();
  startBridge();
}

async function resumeCamera() {
  try {
    const p = await navigator.permissions?.query({ name: 'camera' as PermissionName });
    if (p?.state !== 'granted') return;
  } catch {
    return;
  }
  if ((size.peek() === 'desk' || bridgeVideo.peek() > 0) && cameraState.peek() === 'off') void startCamera(saved.peek().devices.camera);
}

// Render the factory sounds while the page is idle, so the first press plays at once.
prerender();
watchDevices();

// Arabic opens first, so its clips load at idle time too.
if (site.phrasesReady) {
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
  idle(() => {
    void loadIndex().catch(() => undefined);
    void loadLang('ar');
  });
}

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt.value = e as unknown as { prompt(): Promise<unknown> };
});
addEventListener('appinstalled', () => (installPrompt.value = null));

// Cue for Windows: the shell's shortcuts, tray and Pill window (src/app/desktop.ts).
if (__DESKTOP__) void import('./desktop').then((d) => d.startDesktop());

// The desktop app has no service worker: its files are on the computer already.
if (import.meta.env.PROD && !__DESKTOP__) {
  // A new version waits for every console tab to close (see vite.config.ts). If it's already waiting
  // when this page has just opened and nothing has been pressed yet, take it now: one quick reload.
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (!navigator.userActivation?.hasBeenActive && performance.now() < 15_000) void update(true);
    },
  });
}
