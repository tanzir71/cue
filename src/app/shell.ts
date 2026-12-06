// The desktop app's shell as the console sees it (desktop/src-tauri). In the web build `desktop` is
// false and nothing here does anything; src/app/desktop.ts fills it in the desktop build, so the
// console's views never import Tauri themselves.
import { computed, signal } from '@preact/signals';
import { brand } from '../brand';
import { cableFor } from './cable';
import { outputDevices } from './devices';

/** True in Cue for Windows. */
export const desktop: boolean = __DESKTOP__;

/** "Start with Windows", as the shell reports it. */
export const startWithWindows = signal(false);
/** A newer version on the site, or ''. */
export const newVersion = signal('');
/** VB-CABLE is installed (its "CABLE Input" is among the outputs). */
export const cableHere = computed(() => cableFor(outputDevices.value.map((d) => ({ deviceId: d.id, label: d.label }))) !== '');

export const VB_CABLE_URL = 'https://vb-audio.com/Cable/';
export const DOWNLOAD_URL = `${brand.siteUrl}download/`;

/** What the console asks of the shell. Filled by desktop.ts; does nothing on the web. */
export const shell = {
  showPill: () => {},
  setStartWithWindows: (_on: boolean) => {},
  fit: (_w: number, _h: number) => {},
};

/** Links out open in the default browser (the shell turns new windows into that). */
export function openOutside(url: string) {
  window.open(url, '_blank', 'noopener');
}

/** Global shortcuts (hotkeys.rs). They work while another app has focus. */
export const GLOBAL_SHORTCUTS: [string, string][] = [
  ['Ctrl+Shift+1 to 4', 'Pads 1 to 4, or phrases 1 to 4 on the Phrases board'],
  ['Ctrl+Shift+5 (hold)', 'Bleep'],
  ['Ctrl+Shift+6', 'Stop all sounds'],
  ['Ctrl+Shift+7', 'Mute'],
  ['Ctrl+Shift+8', 'Next phrase category'],
  ['Ctrl+Shift+9', 'Me only or Live to call'],
  ['Ctrl+Shift+0', 'Show or hide the Pill'],
];
