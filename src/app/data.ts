// Turns the store and engine signals into the plain data the console views render.
import { computed } from '@preact/signals';
import { PAD_KEYS } from '../content/factory';
import { items, pack } from '../content/phrases';
import { level, playing } from '../engine/audio/engine';
import { langState, recorded } from '../engine/audio/phrases';
import { site } from '../site.config';
import { bleeping, boardOverride, live, muted, padId, prefs, saved, size } from '../state/store';
import type { Board, ConsoleData, PadView, PhraseView } from '../views/types';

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
  const pads = Array.from({ length: 16 }, (_, slot) => padView(p.bank, slot, sounding));
  return {
    live: live.value,
    context: saved.value.context,
    board: board.value,
    bank: p.bank,
    bankLabels: BANK_LABELS,
    pads,
    pillPads: pads.slice(0, 4),
    muted: muted.value,
    bleeping: bleeping.value,
    duck: saved.value.duck,
    voice: p.voice,
    mic: 'off',
    micDevice: '',
    level: level.value,
    tooLoud: false,
    knobs: { cleanup: p.cleanup, gain: 33, monitor: 0 },
    monitorHint: false,
    musicBed: { name: null, level: 0 },
    lang: p.lang,
    category: p.category,
    meanings: saved.value.meanings,
    sayIt: saved.value.sayIt,
    phrases: board.value === 'phrases' ? phraseViews(sounding) : [],
    phraseError: board.value === 'phrases' && langState.value[p.lang] === 'error',
    camera: { device: '', on: false },
    look: p.look,
    moments: { nametag: false, brb: false, timer: false, confetti: false },
    timerText: '5:00',
    nameTag: { name: '', role: '' },
    recording: { on: false, time: '00:00:00', saved: false },
    outputs: p.outputs,
    size: size.value,
    deskAvailable: site.deskReady,
    phrasesAvailable: site.phrasesReady,
    wordmarkLive: live.value,
  };
});
