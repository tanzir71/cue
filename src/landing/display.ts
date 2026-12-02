// Fixed console states for the landing exhibits, matching the designed frames.
import { FACTORY_PADS, PAD_KEYS } from '../content/factory';
import { items, pack, type CategoryId, type LangCode } from '../content/phrases';
import type { ConsoleData, PadView, PhraseView } from '../views/types';

const factoryPad = (slot: number, state: PadView['state'] = 'idle', remaining?: number): PadView => {
  const f = FACTORY_PADS.find((p) => p.slot === slot);
  if (!f) return { slot, label: '', shortcut: PAD_KEYS[slot] ?? '', mode: 'oneshot', state: 'empty' };
  return { slot, label: f.name, shortcut: PAD_KEYS[slot] ?? '', mode: f.mode, state, remaining };
};

export const padBySlot = factoryPad;

export function phraseViews(lang: LangCode, category: CategoryId, playingIndex = -1, remaining = 0.6): PhraseView[] {
  const p = pack(lang);
  return items(lang, category).map((item, i) => ({ item, pack: p, hasAudio: true, playing: i === playingIndex, remaining: i === playingIndex ? remaining : undefined }));
}

export function base(): ConsoleData {
  return {
    live: false,
    context: 'standup',
    board: 'sounds',
    bank: 0,
    bankLabels: ['Bank A', 'Bank B', 'Bank C'],
    pads: Array.from({ length: 16 }, (_, slot) => factoryPad(slot, slot === 12 ? 'looping' : 'idle')),
    // The Pill's four pads as designed: Applause, Rimshot, Ta-da, Crickets.
    pillPads: [factoryPad(4), factoryPad(5), factoryPad(8), factoryPad(7)],
    muted: false,
    bleeping: false,
    duck: true,
    voice: 'natural',
    mic: 'on',
    micDevice: 'USB condenser mic',
    level: 0.56,
    tooLoud: false,
    knobs: { cleanup: 60, gain: 25, monitor: 85 },
    monitorHint: false,
    musicBed: { name: 'Lo-fi bed', level: 0.9 },
    lang: 'ar',
    category: 'idioms',
    meanings: true,
    sayIt: true,
    phrases: phraseViews('ar', 'idioms'),
    phraseError: false,
    camera: { device: 'Built-in webcam', on: true },
    look: 'soft',
    moments: { nametag: true, brb: false, timer: false, confetti: false },
    timerText: '4:59',
    nameTag: { name: 'Maya Okafor', role: 'Host, The Side Desk' },
    recording: { on: true, time: '00:12:48', saved: true },
    outputs: { headphones: true, recording: true, obs: false, call: false },
    size: 'desk',
    deskAvailable: true,
    phrasesAvailable: true,
    wordmarkLive: false,
  };
}

export const pillDisplay = (): ConsoleData => base();
export const deckDisplay = (): ConsoleData => ({ ...base(), size: 'deck' });
export const deskDisplay = (): ConsoleData => ({ ...base(), context: 'podcast' });
export const meetingPill = (): ConsoleData => {
  const d = base();
  d.live = true;
  d.wordmarkLive = true;
  d.pillPads = [factoryPad(4, 'playing'), factoryPad(5), factoryPad(8), factoryPad(7)];
  return d;
};
