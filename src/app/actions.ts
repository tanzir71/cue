// What the console's controls do in the app.
import type { PadMode } from '../content/factory';
import * as engine from '../engine/audio/engine';
import { tapOrHold } from '../engine/audio/tapHold';
import { sounds } from '../state/idb';
import { FACTORY_VOLUME, type PadMeta } from '../state/persist';
import { bleeping, live, muted, padAt, padId, prefs, removePad, setPad, sheet, sizeOverride, update, updatePrefs, type Sheet } from '../state/store';
import { VOICES, type ConsoleActions, type ContextId, type Finish, type Size, type VoiceId } from '../views/types';

export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_SECONDS = 60;

const play = (m: PadMeta): engine.PadPlay => ({ id: padId(m.bank, m.slot), source: m.source, mode: m.mode, volume: m.volume, allowInCalls: m.allowInCalls });

/* ---------- Sheets ---------- */

let anchor: HTMLElement | null = null;

export function openSheet(s: Sheet, from?: HTMLElement | null) {
  if (from) anchor = from;
  sheet.value = s;
}

export function closeSheet() {
  sheet.value = null;
  const a = anchor;
  anchor = null;
  if (a?.isConnected) a.focus();
}

/* ---------- Pads ---------- */

export function padDown(slot: number, bank = prefs.value.bank) {
  const meta = padAt(bank, slot);
  if (!meta?.source) {
    openSheet({ kind: 'pad', bank, slot });
    return;
  }
  void engine.padDown(play(meta));
}

export function padUp(slot: number, bank = prefs.value.bank) {
  const meta = padAt(bank, slot);
  if (meta?.source) engine.padUp(play(meta));
}

export function editPad(slot: number, from?: HTMLElement | null, bank = prefs.value.bank) {
  openSheet({ kind: 'pad', bank, slot }, from);
}

function patchPad(bank: number, slot: number, patch: Partial<PadMeta>) {
  const meta = padAt(bank, slot) ?? { bank, slot, name: '', source: '', mode: 'oneshot' as PadMode, volume: FACTORY_VOLUME, allowInCalls: true, durationMs: 0 };
  setPad({ ...meta, ...patch });
}

export const renamePad = (bank: number, slot: number, name: string) => patchPad(bank, slot, { name });
export const setPadVolume = (bank: number, slot: number, volume: number) => patchPad(bank, slot, { volume });
export const setPadAllow = (bank: number, slot: number, allowInCalls: boolean) => {
  engine.stopPad(padId(bank, slot));
  patchPad(bank, slot, { allowInCalls });
};
export const setPadMode = (bank: number, slot: number, mode: PadMode) => {
  engine.stopPad(padId(bank, slot));
  patchPad(bank, slot, { mode });
};

async function dropUserSound(source: string) {
  engine.forget(source);
  if (source.startsWith('user:')) await sounds.delete(source.slice(5)).catch(() => undefined);
}

/** Loads a file onto a pad. Resolves with the error to show in the Sound field, or null. */
export async function loadSound(bank: number, slot: number, file: File): Promise<string | null> {
  if (file.size > MAX_BYTES) return 'Too big. Files can be up to 20 MB.';
  let buffer: AudioBuffer;
  try {
    buffer = await engine.decodeFile(await file.arrayBuffer());
  } catch {
    return 'Can’t read this file';
  }
  if (buffer.duration > MAX_SECONDS) return 'Too long. Sounds can be up to 60 s.';
  const id = crypto.randomUUID();
  try {
    await sounds.put(id, file);
  } catch {
    return 'Can’t save this file';
  }
  const old = padAt(bank, slot);
  engine.stopPad(padId(bank, slot));
  if (old?.source) await dropUserSound(old.source);
  const name = old?.name || file.name.replace(/\.[^.]+$/, '').slice(0, 24);
  patchPad(bank, slot, { name, source: `user:${id}`, fileName: file.name, durationMs: Math.round(buffer.duration * 1000) });
  return null;
}

export async function removeSound(bank: number, slot: number) {
  const old = padAt(bank, slot);
  engine.stopPad(padId(bank, slot));
  removePad(bank, slot);
  if (old?.source) await dropUserSound(old.source);
}

export async function dropOnPad(slot: number, file: File, bank = prefs.value.bank) {
  openSheet({ kind: 'pad', bank, slot, busy: true });
  const error = await loadSound(bank, slot, file);
  if (sheet.value?.kind === 'pad' && sheet.value.bank === bank && sheet.value.slot === slot) sheet.value = { kind: 'pad', bank, slot, error: error ?? undefined };
}

/* ---------- Voice keys: tap keeps, hold borrows ---------- */

let voiceDownAt = 0;
let voiceBefore: VoiceId | null = null;

function nextVoice(v: VoiceId): VoiceId {
  const i = VOICES.findIndex((x) => x.id === v);
  return VOICES[(i + 1) % VOICES.length]!.id;
}

export function voiceDown(v: VoiceId | 'next') {
  voiceDownAt = performance.now();
  voiceBefore = prefs.value.voice;
  updatePrefs({ voice: v === 'next' ? nextVoice(prefs.value.voice) : v });
}

export function voiceUp() {
  if (voiceBefore && tapOrHold(voiceDownAt, performance.now()) === 'hold') updatePrefs({ voice: voiceBefore });
  voiceBefore = null;
}

/* ---------- Switches ---------- */

export function setLive(on: boolean) {
  live.value = on;
}

export function setContext(c: ContextId) {
  // Safety: a new context always starts in Me only.
  live.value = false;
  update((s) => ({ ...s, context: c }));
}

export function setSize(s: Size) {
  sizeOverride.value = null;
  update((x) => ({ ...x, size: s }));
}

export function setFinish(f: Finish) {
  update((s) => ({ ...s, finish: f }));
}

export function setBank(b: number) {
  updatePrefs({ bank: (b + 3) % 3 });
}

export function bleepDown() {
  bleeping.value = true;
  engine.bleep(true);
}

export function bleepUp() {
  bleeping.value = false;
  engine.bleep(false);
}

export const toggleMute = () => (muted.value = !muted.value);
export const toggleDuck = () => update((s) => ({ ...s, duck: !s.duck }));

export function stopAll() {
  engine.stopAll();
}

export function toggleMenu(from?: HTMLElement | null) {
  if (sheet.value?.kind === 'menu') closeSheet();
  else openSheet({ kind: 'menu' }, from);
}

export const actions: ConsoleActions = {
  setLive,
  setContext,
  setBank,
  setSize,
  padDown: (slot) => padDown(slot),
  padUp: (slot) => padUp(slot),
  editPad: (slot, el) => editPad(slot, el),
  dropOnPad: (slot, file) => void dropOnPad(slot, file),
  pillPadDown: (i) => padDown(i),
  pillPadUp: (i) => padUp(i),
  bleepDown,
  bleepUp,
  toggleMute,
  toggleDuck,
  voiceDown,
  voiceUp: () => voiceUp(),
  stopAll,
  openMenu: (el) => toggleMenu(el),
  openDeck: () => setSize('deck'),
};

