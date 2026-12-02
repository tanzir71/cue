// Turns the store and engine signals into the plain data the console views render.
import { computed, signal } from '@preact/signals';
import { PAD_KEYS } from '../content/factory';
import { items, pack } from '../content/phrases';
import { level, musicLevel, playing } from '../engine/audio/engine';
import { micLabel, micLevel, micState, tooLoud } from '../engine/audio/mic';
import { langState, recorded } from '../engine/audio/phrases';
import { recordSaved, recordTime, recording } from '../engine/audio/recorder';
import { cameraLabel, cameraState } from '../engine/video/camera';
import { site } from '../site.config';
import { OBS_BANK } from '../state/persist';
import { bleeping, boardOverride, editing, live, muted, padId, prefs, saved, size } from '../state/store';
import type { Board, ConsoleData, MicState, PadView, PhraseView } from '../views/types';
import { momentKeys, previewTag, timerLabel } from './moments';
import { activeBank, obsConnected, obsPadViews } from './obsLink';

/** Shown for 5 s the first time Monitor goes above 0. */
export const monitorHint = signal(false);

export const mic = computed<MicState>(() => {
  const m = micState.value;
  return m === 'starting' ? 'asking' : m;
});

export const BANK_LABELS = ['Bank A', 'Bank B', 'Bank C'];

export function padView(bank: number, slot: number, sounding: Record<string, 'playing' | 'looping'>): PadView {
  const meta = saved.value.pads.find((p) => p.bank === bank && p.slot === slot);
  const id = padId(bank, slot);
  const shortcut = PAD_KEYS[slot] ?? '';
  if (!meta || !meta.source) return { id, slot, label: meta?.name ?? '', shortcut, mode: meta?.mode ?? 'oneshot', state: 'empty' };
  return { id, slot, label: meta.name, shortcut, mode: meta.mode, state: sounding[id] ?? 'idle' };
}

/** The board on screen. The Pill has no phrase board. */
export const board = computed<Board>(() => (size.value === 'pill' || !site.phrasesReady ? 'sounds' : (boardOverride.value ?? prefs.value.board)));

/** The loop pad playing on the music bus (the Desk's Music bed row). */
function musicBedName(sounding: Record<string, 'playing' | 'looping'>): string | null {
  for (const [id, state] of Object.entries(sounding)) {
    if (state !== 'looping') continue;
    const meta = saved.value.pads.find((p) => padId(p.bank, p.slot) === id);
    if (meta?.mode === 'loop') return meta.name;
  }
  return null;
}

function phraseViews(sounding: Record<string, 'playing' | 'looping'>): PhraseView[] {
  const { lang, category } = prefs.value;
  const p = pack(lang);
  const rec = recorded.value;
  // Until the index has loaded, keys look ready; a key without a recording turns disabled once it has.
  return items(lang, category).map((item, i) => ({ item, pack: p, shortcut: String(i + 1), playing: !!sounding[item.id], hasAudio: !rec || rec.has(item.id) }));
}

export const consoleData = computed<ConsoleData>(() => {
  const p = prefs.value;
  const sounding = playing.value;
  const bank = activeBank.value;
  const pads = bank === OBS_BANK ? obsPadViews() : Array.from({ length: 16 }, (_, slot) => padView(bank, slot, sounding));
  return {
    live: live.value,
    context: saved.value.context,
    board: board.value,
    bank,
    bankLabels: obsConnected.value ? [...BANK_LABELS, 'OBS'] : BANK_LABELS,
    pads,
    pillPads: pads.slice(0, 4),
    muted: muted.value,
    bleeping: bleeping.value,
    duck: saved.value.duck,
    voice: p.voice,
    mic: mic.value,
    micDevice: micLabel.value,
    level: mic.value === 'on' ? micLevel.value : level.value,
    tooLoud: tooLoud.value,
    knobs: { cleanup: p.cleanup, gain: saved.value.gain, monitor: saved.value.monitor },
    monitorHint: monitorHint.value,
    musicBed: { name: musicBedName(sounding), level: musicLevel.value },
    lang: p.lang,
    category: p.category,
    meanings: saved.value.meanings,
    sayIt: saved.value.sayIt,
    phrases: board.value === 'phrases' ? phraseViews(sounding) : [],
    phraseError: board.value === 'phrases' && langState.value[p.lang] === 'error',
    camera: { device: cameraLabel.value, on: cameraState.value === 'on' },
    look: p.look,
    moments: momentKeys.value,
    previewTag: previewTag.value,
    timerText: timerLabel.value,
    nameTag: saved.value.nameTag,
    recording: { on: recording.value, time: recordTime.value, saved: recordSaved.value },
    outputs: p.outputs,
    size: size.value,
    editing: editing.value,
    deskAvailable: site.deskReady,
    phrasesAvailable: site.phrasesReady,
    wordmarkLive: live.value,
  };
});
