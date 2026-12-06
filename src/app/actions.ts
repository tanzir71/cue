// What the console's controls do in the app.
import { brand } from '../brand';
import type { PadMode } from '../content/factory';
import { CATEGORIES, copyForChat, findItem, items, type CategoryId, type LangCode } from '../content/phrases';
import * as engine from '../engine/audio/engine';
import { micState, startMic, stopMic } from '../engine/audio/mic';
import { clipUrl, recorded, retryLang, sayPhrase } from '../engine/audio/phrases';
import { recording, startRecording, stopRecording } from '../engine/audio/recorder';
import { tapOrHold } from '../engine/audio/tapHold';
import { connectObs, disconnectObs, obsError } from '../engine/obs/obs';
import { cameraState, startCamera, stopCamera } from '../engine/video/camera';
import { sounds } from '../state/idb';
import { FACTORY_VOLUME, OBS_BANK, type PadMeta } from '../state/persist';
import { site } from '../site.config';
import { bleeping, boardOverride, editing, live, muted, padAt, padId, prefs, removePad, saved, setPad, sheet, size, sizeOverride, update, updatePrefs, type Sheet } from '../state/store';
import { board, monitorHint } from './data';
import { safeMic } from './devices';
import { toggleMoment } from './moments';
import { activeBank, bankCount, forward, obsPadDown } from './obsLink';
import { VOICES, type Board, type ConsoleActions, type ContextId, type Finish, type LookId, type OutputId, type Size, type VoiceId } from '../views/types';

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

export function padDown(slot: number, bank = activeBank.value) {
  if (bank === OBS_BANK) return obsPadDown(slot);
  if (editing.value) return editPad(slot, document.querySelector<HTMLElement>(`.pad[data-slot="${slot}"]`), bank);
  const meta = padAt(bank, slot);
  if (!meta?.source) {
    openSheet({ kind: 'pad', bank, slot });
    return;
  }
  void engine.padDown(play(meta));
}

export function padUp(slot: number, bank = activeBank.value) {
  if (bank === OBS_BANK) return;
  const meta = padAt(bank, slot);
  if (meta?.source) engine.padUp(play(meta));
}

export function editPad(slot: number, from?: HTMLElement | null, bank = activeBank.value) {
  if (bank === OBS_BANK) return;
  openSheet({ kind: 'pad', bank, slot }, from);
}

/** The Desk's Edit pads key: while it is on, pressing a pad opens its editor. */
export function toggleEditPads() {
  editing.value = !editing.value;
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

export async function dropOnPad(slot: number, file: File, bank = activeBank.value) {
  if (bank === OBS_BANK) return;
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
  boardOverride.value = null;
  update((s) => ({ ...s, context: c }));
}

export function setSize(s: Size) {
  sizeOverride.value = null;
  update((x) => ({ ...x, size: s }));
}

export function setFinish(f: Finish) {
  update((s) => ({ ...s, finish: f }));
}

/** Banks A to C, and OBS while it is connected. */
export function setBank(b: number) {
  const n = bankCount.value;
  updatePrefs({ bank: ((b % n) + n) % n });
}

export function bleepDown() {
  bleeping.value = true;
  engine.bleep(true);
}

export function bleepUp() {
  bleeping.value = false;
  engine.bleep(false);
}

/* ---------- Phrase board ---------- */

export function setBoard(b: Board) {
  boardOverride.value = null;
  updatePrefs({ board: b });
}

export function toggleBoard() {
  if (size.value === 'pill' || !site.phrasesReady) return;
  setBoard(board.value === 'phrases' ? 'sounds' : 'phrases');
}

/** Changing language keeps the category. */
export function setLang(l: LangCode) {
  updatePrefs({ lang: l });
}

export function setCategory(c: CategoryId) {
  updatePrefs({ category: c });
}

export function stepCategory(step: number) {
  const i = CATEGORIES.findIndex((c) => c.id === prefs.value.category);
  setCategory(CATEGORIES[(i + step + CATEGORIES.length) % CATEGORIES.length]!.id);
}

export const toggleMeanings = () => update((s) => ({ ...s, meanings: !s.meanings }));
export const toggleSayIt = () => update((s) => ({ ...s, sayIt: !s.sayIt }));

export function phraseDown(id: string) {
  if (recorded.value && !recorded.value.has(id)) return;
  void sayPhrase(id);
  const found = findItem(id);
  if (found) forward({ type: 'phrase', id, lang: found.pack.lang });
}

/** Keys 1 to 8 on the phrase board. */
export function phraseAt(i: number) {
  const item = items(prefs.value.lang, prefs.value.category)[i];
  if (item) phraseDown(item.id);
}

export function phraseMenu(id: string, from?: HTMLElement | null) {
  openSheet({ kind: 'phrase', id }, from);
}

/** Dragging a key out drops its clip into Slack or any app that takes files (Chrome and Edge). */
export function phraseDragStart(id: string, e: DragEvent) {
  const dt = e.dataTransfer;
  if (!dt) return;
  const url = new URL(clipUrl(id), location.href).href;
  dt.setData('DownloadURL', `audio/mpeg:${id}.mp3:${url}`);
  dt.effectAllowed = 'copy';
}

export function retryPhrases() {
  void retryLang(prefs.value.lang);
}

async function writeClipboard(text: string, doc: Document): Promise<boolean> {
  const nav = doc.defaultView?.navigator ?? navigator;
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    // The floating window or an older browser: copy through a hidden text field.
    const back = doc.activeElement as HTMLElement | null;
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    doc.body.append(area);
    area.select();
    const ok = doc.execCommand('copy');
    area.remove();
    back?.focus({ preventScroll: true });
    return ok;
  }
}

/** Phrase menu: "Copy for chat" or "Copy text". */
export async function copyPhrase(id: string, what: 'chat' | 'text', from: HTMLElement) {
  const found = findItem(id);
  if (!found) return;
  const text = what === 'chat' ? copyForChat(found.pack, found.item) : found.item.native;
  const ok = await writeClipboard(text, from.ownerDocument);
  if (sheet.value?.kind === 'phrase' && sheet.value.id === id) sheet.value = { kind: 'phrase', id, note: ok ? 'Copied.' : 'Can’t copy here. Select the text and copy it instead.' };
}

/** Phrase menu: "Save clip" downloads `<id>.mp3`. */
export function saveClip(id: string, from: HTMLElement) {
  const a = from.ownerDocument.createElement('a');
  a.href = new URL(clipUrl(id), location.href).href;
  a.download = `${id}.mp3`;
  from.ownerDocument.body.append(a);
  a.click();
  a.remove();
}

/* ---------- Microphone ---------- */

/** "Turn on mic" (and "Try again"). Call from a press: it also unlocks audio. */
export async function micOn() {
  const state = await startMic(await safeMic(saved.value.devices.mic));
  if (state === 'on') update((s) => (s.micOn ? s : { ...s, micOn: true }));
}

export function micOff() {
  stopMic();
  update((s) => ({ ...s, micOn: false }));
}

export function setMicDevice(id: string) {
  update((x) => ({ ...x, devices: { ...x.devices, mic: id } }));
  if (micState.value === 'on') void safeMic(id).then(startMic);
}

let hintTimer: ReturnType<typeof setTimeout> | undefined;

export function setKnob(k: 'cleanup' | 'gain' | 'monitor', v: number) {
  const value = Math.round(v);
  if (k === 'cleanup') return updatePrefs({ cleanup: value });
  if (k === 'gain') return update((s) => ({ ...s, gain: value }));
  // The first time Monitor goes above 0, warn about echo for 5 s.
  const first = value > 0 && !saved.value.monitorHintSeen;
  update((s) => ({ ...s, monitor: value, monitorHintSeen: s.monitorHintSeen || value > 0 }));
  if (first) {
    monitorHint.value = true;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => (monitorHint.value = false), 5000);
  }
}

/* ---------- Recorder ---------- */

export function toggleRecord(from?: HTMLElement | null) {
  if (recording.value) void stopRecording(from?.ownerDocument.defaultView ?? window);
  else startRecording();
}

export const toggleMute = () => (muted.value = !muted.value);
export const toggleDuck = () => update((s) => ({ ...s, duck: !s.duck }));

export function stopAll() {
  engine.stopAll();
  forward({ type: 'stop' });
}

/* ---------- Desk: outputs, camera, looks, moments ---------- */

export function toggleOutput(o: OutputId) {
  const outputs = prefs.value.outputs;
  updatePrefs({ outputs: { ...outputs, [o]: !outputs[o] } });
}

export function setLook(l: LookId) {
  updatePrefs({ look: l });
}

/** "Turn on camera" (and "Try again"). */
export async function cameraOn() {
  const state = await startCamera(saved.value.devices.camera);
  if (state === 'on') update((s) => (s.cameraOn ? s : { ...s, cameraOn: true }));
}

export function cameraOff() {
  stopCamera();
  update((s) => ({ ...s, cameraOn: false }));
}

export function setCameraDevice(id: string) {
  update((x) => ({ ...x, devices: { ...x.devices, camera: id } }));
  if (cameraState.value === 'on') void startCamera(id);
}

export function setNameTag(patch: Partial<{ name: string; role: string }>) {
  update((s) => ({ ...s, nameTag: { ...s.nameTag, ...patch } }));
}

/* ---------- OBS ---------- */

export function setObs(patch: Partial<{ address: string; password: string }>) {
  update((s) => ({ ...s, obs: { ...s.obs, ...patch } }));
}

/** The Settings key: Connect, or disconnect once Connected. */
export async function toggleObs(connectedNow: boolean) {
  if (connectedNow) {
    disconnectObs();
    update((s) => ({ ...s, obs: { ...s.obs, auto: false } }));
    return;
  }
  const { address, password } = saved.value.obs;
  update((s) => ({ ...s, obs: { ...s.obs, auto: true } }));
  const ok = await connectObs(address.trim(), password);
  // A wrong password isn't retried, now or next time the app opens.
  if (!ok && obsError.value === 'auth') update((s) => ({ ...s, obs: { ...s.obs, auto: false } }));
}

/** The overlay's address for an OBS browser source. The connection rides in the hash, never in storage. */
export function browserSourceUrl(): string {
  const { address, password } = saved.value.obs;
  // Cue for Windows serves its pages to itself alone, so OBS loads the overlay from the site.
  const page = __DESKTOP__ ? `${brand.siteUrl}app/obs/` : new URL(`${import.meta.env.BASE_URL}app/obs/`, location.origin).href;
  const hash = new URLSearchParams({ ws: address.trim() });
  if (password) hash.set('pw', password);
  return `${page}#${hash.toString()}`;
}

/** Settings: "Copy browser source URL". Resolves true once copied. */
export function copyBrowserSource(from: HTMLElement): Promise<boolean> {
  return writeClipboard(browserSourceUrl(), from.ownerDocument);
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
  setBoard,
  setLang,
  setCategory,
  toggleMeanings,
  toggleSayIt,
  phraseDown,
  phraseMenu,
  phraseDragStart,
  retryPhrases,
  micOn: () => void micOn(),
  setKnob,
  toggleRecord: () => toggleRecord(),
  editPads: toggleEditPads,
  toggleOutput,
  setLook,
  toggleMoment,
  cameraOn: () => void cameraOn(),
};

