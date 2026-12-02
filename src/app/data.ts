// Turns the store and engine signals into the plain data the console views render.
import { computed } from '@preact/signals';
import { PAD_KEYS } from '../content/factory';
import { level, playing } from '../engine/audio/engine';
import { site } from '../site.config';
import { padId, prefs, saved, size, bleeping, live, muted } from '../state/store';
import type { ConsoleData, PadView } from '../views/types';

export const BANK_LABELS = ['Bank A', 'Bank B', 'Bank C'];

export function padView(bank: number, slot: number, sounding: Record<string, 'playing' | 'looping'>): PadView {
  const meta = saved.value.pads.find((p) => p.bank === bank && p.slot === slot);
  const id = padId(bank, slot);
  const shortcut = PAD_KEYS[slot] ?? '';
  if (!meta || !meta.source) return { id, slot, label: meta?.name ?? '', shortcut, mode: meta?.mode ?? 'oneshot', state: 'empty' };
  return { id, slot, label: meta.name, shortcut, mode: meta.mode, state: sounding[id] ?? 'idle' };
}

export const consoleData = computed<ConsoleData>(() => {
  const p = prefs.value;
  const sounding = playing.value;
  const pads = Array.from({ length: 16 }, (_, slot) => padView(p.bank, slot, sounding));
  return {
    live: live.value,
    context: saved.value.context,
    board: 'sounds',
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
    meanings: true,
    sayIt: true,
    phrases: [],
    phraseError: false,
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
