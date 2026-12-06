// The app's state as signals. Persisted parts live in `saved` and are written back to cue.v1.
import { computed, effect, signal } from '@preact/signals';
import type { Board, ContextId, Size } from '../views/types';
import { site } from '../site.config';
import { load, save, type ContextPrefs, type PadMeta, type Saved } from './persist';

export const saved = signal<Saved>(load());

let writeTimer: ReturnType<typeof setTimeout> | undefined;
effect(() => {
  const s = saved.value;
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => save(s), 150);
});
addEventListener('pagehide', () => {
  clearTimeout(writeTimer);
  save(saved.value);
});

/** Session-only state. Every session starts in Me only. */
export const live = signal(false);
export const muted = signal(false);
export const bleeping = signal(false);
/** Edit pads (the Desk): pressing a pad opens its editor instead of playing it. */
export const editing = signal(false);

export type Sheet =
  | { kind: 'menu' }
  | { kind: 'settings' }
  | { kind: 'pad'; bank: number; slot: number; error?: string; busy?: boolean }
  | { kind: 'phrase'; id: string; note?: string }
  /** Cue for Windows, the first time it opens: how calls hear it. */
  | { kind: 'welcome' };
export const sheet = signal<Sheet | null>(null);
/** Where the console is shown: in this tab, or a floating window. */
export const floating = signal<null | 'pip' | 'popup'>(null);
/** The install prompt, while the browser offers one. */
export const installPrompt = signal<{ prompt(): Promise<unknown> } | null>(null);

/** `?size=pill|deck|desk` shows a size without saving it (screenshots, links). */
const params = new URLSearchParams(location.search);
const sizeParam = params.get('size');
export const sizeOverride = signal<Size | null>(sizeParam === 'pill' || sizeParam === 'deck' || sizeParam === 'desk' ? sizeParam : null);
const boardParam = params.get('board');
/** `?board=phrases` opens the phrase board for this visit (screenshots and links), without saving it. */
export const boardOverride = signal<Board | null>(boardParam === 'sounds' || boardParam === 'phrases' ? boardParam : null);

export const size = computed<Size>(() => {
  const s = sizeOverride.value ?? saved.value.size;
  return s === 'desk' && !site.deskReady ? 'deck' : s;
});

export const contextId = computed<ContextId>(() => saved.value.context);
export const prefs = computed<ContextPrefs>(() => saved.value.contexts[saved.value.context]);

export function update(fn: (s: Saved) => Saved) {
  saved.value = fn(saved.value);
}

export function updatePrefs(patch: Partial<ContextPrefs>) {
  update((s) => ({ ...s, contexts: { ...s.contexts, [s.context]: { ...s.contexts[s.context], ...patch } } }));
}

export const padId = (bank: number, slot: number) => `${bank}-${slot}`;

export function padAt(bank: number, slot: number): PadMeta | undefined {
  return saved.value.pads.find((p) => p.bank === bank && p.slot === slot);
}

export function setPad(meta: PadMeta) {
  update((s) => ({ ...s, pads: [...s.pads.filter((p) => !(p.bank === meta.bank && p.slot === meta.slot)), meta] }));
}

export function removePad(bank: number, slot: number) {
  update((s) => ({ ...s, pads: s.pads.filter((p) => !(p.bank === bank && p.slot === slot)) }));
}
