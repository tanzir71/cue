// The console app (/app/).
import { effect } from '@preact/signals';
import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import '../styles/app.css';
import * as engine from '../engine/audio/engine';
import { prerender } from '../engine/audio/factory';
import { installPrompt, live, prefs, saved } from '../state/store';
import { App } from './App';
import { watchDevices } from './devices';
import { attachKeyboard } from './keyboard';

render(<App />, document.getElementById('app')!);
attachKeyboard(document);

effect(() => engine.setLive(live.value));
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

// Render the factory sounds while the page is idle, so the first press plays at once.
prerender();
watchDevices();

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt.value = e as unknown as { prompt(): Promise<unknown> };
});
addEventListener('appinstalled', () => (installPrompt.value = null));

if (import.meta.env.PROD) registerSW({ immediate: true });
