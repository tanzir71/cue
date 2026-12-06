// The console's end of the desktop link (desktop/src-tauri). Loaded only in the desktop build.
// The shell's global shortcuts, tray and Pill window send `cue:to-console`; the console answers with
// its state on `cue:from-console`. Messages are checked by the same reader as the extension's, and
// only shortcuts, Pill keys and the state watch are accepted.
import { effect } from '@preact/signals';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { brand } from '../brand';
import { readToConsole, type FromConsole } from '../bridge/protocol';
import { saved, sheet, update } from '../state/store';
import { remote } from './bridge';
import { cableFor, newer } from './cable';
import { outputDevices, refreshOutputs } from './devices';
import { newVersion, shell, startWithWindows } from './shell';

declare const __APP_VERSION__: string;

const TO_CONSOLE = 'cue:to-console';
const FROM_CONSOLE = 'cue:from-console';
/** First run, and the last version check. Kept apart from the console's own saved state. */
const KEY = 'cue.desktop';
const DAY = 24 * 60 * 60 * 1000;

interface Local {
  welcomed?: boolean;
}
function local(): Local {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Local;
  } catch {
    return {};
  }
}
function setLocal(patch: Local) {
  localStorage.setItem(KEY, JSON.stringify({ ...local(), ...patch }));
}

const send = (msg: FromConsole) => void emit(FROM_CONSOLE, msg);

/** The site says which version is current (desktop/version.json). Nothing is sent but the request. */
async function checkVersion() {
  try {
    const r = await fetch(`${brand.siteUrl}desktop/version.json`, { cache: 'no-store' });
    const v = ((await r.json()) as { version?: unknown }).version;
    if (typeof v === 'string' && newer(v, __APP_VERSION__)) {
      newVersion.value = v;
      void invoke('version_out', { version: v });
    }
  } catch {
    /* offline: try again tomorrow */
  }
}

let lastFit = '';

export function startDesktop() {
  document.body.classList.add('float', 'desktop');

  shell.showPill = () => void invoke('pill', { on: true });
  shell.setStartWithWindows = (on) => void invoke<boolean>('autostart', { on }).then((v) => (startWithWindows.value = v));
  shell.fit = (w, h) => {
    const key = `${w}x${h}`;
    if (key === lastFit) return;
    lastFit = key;
    void invoke('fit', { w, h });
  };
  void invoke<boolean>('autostart').then((v) => (startWithWindows.value = v));

  void listen<unknown>(TO_CONSOLE, (e) => {
    const m = readToConsole(e.payload);
    if (!m) return;
    // The shell always watches (the tray's Live tick), so a watch is never turned off from here.
    if (m.type === 'watch') remote({ type: 'watch', on: true }, send);
    else if (m.type === 'command' || m.type === 'action') remote(m, send);
  });
  remote({ type: 'watch', on: true }, send);

  // Device names show once the page may use the mic, which the app allows; then VB-CABLE's
  // "CABLE Input" becomes the Call output, unless you picked one.
  void refreshOutputs(true);
  effect(() => {
    const outs = outputDevices.value;
    if (saved.peek().devices.call) return;
    const id = cableFor(outs.map((d) => ({ deviceId: d.id, label: d.label })));
    if (id) update((s) => ({ ...s, devices: { ...s.devices, call: id } }));
  });

  // The first time Cue opens: how calls hear it.
  if (!local().welcomed) {
    setLocal({ welcomed: true });
    sheet.value = { kind: 'welcome' };
  }

  void checkVersion();
  setInterval(() => void checkVersion(), DAY);
}
