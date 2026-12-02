// The console app (/app/).
import { effect } from '@preact/signals';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import '../styles/app.css';
import * as engine from '../engine/audio/engine';
import { prerender } from '../engine/audio/factory';
import { configureMic, setCleanup, setDuck, setMicGain, setMonitor, setVoice } from '../engine/audio/mic';
import { loadIndex, loadLang } from '../engine/audio/phrases';
import { site } from '../site.config';
import { installPrompt, live, muted, prefs, saved } from '../state/store';
import { micOn } from './actions';
import { App } from './App';
import { board } from './data';
import { watchDevices } from './devices';
import { attachKeyboard } from './keyboard';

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
effect(() => {
  const o = prefs.value.outputs;
  engine.setOutput('headphones', o.headphones);
  engine.setOutput('recording', o.recording);
  engine.setOutput('call', o.call);
});
effect(() => {
  const d = saved.value.devices;
  void engine.setSinks({ headphones: d.headphones, call: d.call });
});

// The phrase board loads the language on screen.
effect(() => {
  if (board.value === 'phrases') void loadLang(prefs.value.lang);
});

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

if (import.meta.env.PROD) registerSW({ immediate: true });
