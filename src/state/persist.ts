// Settings and pad metadata: one versioned JSON object in localStorage (`cue.v1`).
// The landing page imports this too, to save a finish picked there as the app's default.
import { FACTORY_PADS, type PadMode } from '../content/factory';
import type { CategoryId, LangCode } from '../content/phrases';
import type { Board, ContextId, Finish, LookId, OutputId, Size, VoiceId } from '../views/types';

export const KEY = 'cue.v1';

export interface PadMeta {
  bank: number;
  slot: number;
  name: string;
  /** `factory:<id>`, `user:<id>`, or '' while a named pad has no sound yet. */
  source: string;
  fileName?: string;
  mode: PadMode;
  volume: number;
  allowInCalls: boolean;
  durationMs: number;
}

export interface ContextPrefs {
  board: Board;
  bank: number;
  lang: LangCode;
  category: CategoryId;
  voice: VoiceId;
  cleanup: number;
  outputs: Record<OutputId, boolean>;
  look: LookId;
}

export interface Saved {
  v: 1;
  context: ContextId;
  contexts: Record<ContextId, ContextPrefs>;
  size: Size;
  finish: Finish;
  duck: boolean;
  /** Phrase keys show their meaning and how to say it (the phrase board's toggles). */
  meanings: boolean;
  sayIt: boolean;
  /** Mic Gain and Monitor knobs (0..100); the Clean-up knob is per context. */
  gain: number;
  monitor: number;
  /** The mic was on last time, so it comes back on with the first press. */
  micOn: boolean;
  /** The Monitor hint has been shown once. */
  monitorHintSeen: boolean;
  pads: PadMeta[];
  devices: { headphones: string; call: string; mic: string; camera: string };
}

const contextDefaults = (): ContextPrefs => ({
  board: 'sounds',
  bank: 0,
  lang: 'ar',
  category: 'idioms',
  voice: 'natural',
  cleanup: 60,
  outputs: { headphones: true, recording: true, obs: false, call: true },
  look: 'natural',
});

export const FACTORY_VOLUME = 85;

export function factoryPads(): PadMeta[] {
  return FACTORY_PADS.map((p) => ({
    bank: 0,
    slot: p.slot,
    name: p.name,
    source: `factory:${p.sound}`,
    mode: p.mode,
    volume: FACTORY_VOLUME,
    allowInCalls: true,
    durationMs: 0,
  }));
}

export function defaults(): Saved {
  return {
    v: 1,
    context: 'standup',
    contexts: { standup: contextDefaults(), client: contextDefaults(), podcast: contextDefaults(), stream: contextDefaults() },
    size: 'deck',
    finish: 'cobalt',
    duck: true,
    meanings: true,
    sayIt: true,
    gain: 33,
    monitor: 0,
    micOn: false,
    monitorHintSeen: false,
    pads: factoryPads(),
    devices: { headphones: '', call: '', mic: '', camera: '' },
  };
}

const CONTEXT_IDS: ContextId[] = ['standup', 'client', 'podcast', 'stream'];
const FINISH_IDS: Finish[] = ['cobalt', 'graphite', 'putty'];
const LANG_IDS: LangCode[] = ['ar', 'fr', 'es', 'zh', 'ms'];
const CATEGORY_IDS: CategoryId[] = ['idioms', 'proverbs', 'reactions', 'words'];

const knob = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 100 ? v : fallback);

/** Reads `cue.v1`, keeping anything valid and filling the rest from the defaults. */
export function load(): Saved {
  const d = defaults();
  let raw: unknown;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return d;
  }
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1) return d;
  const r = raw as Partial<Saved>;
  const contexts = { ...d.contexts };
  for (const id of CONTEXT_IDS) {
    const c = r.contexts?.[id];
    if (c && typeof c === 'object') {
      const x = { ...contextDefaults(), ...c, outputs: { ...contextDefaults().outputs, ...c.outputs } };
      if (!LANG_IDS.includes(x.lang)) x.lang = 'ar';
      if (!CATEGORY_IDS.includes(x.category)) x.category = 'idioms';
      if (x.board !== 'sounds' && x.board !== 'phrases') x.board = 'sounds';
      contexts[id] = x;
    }
  }
  return {
    v: 1,
    context: CONTEXT_IDS.includes(r.context as ContextId) ? (r.context as ContextId) : d.context,
    contexts,
    size: r.size === 'pill' || r.size === 'deck' || r.size === 'desk' ? r.size : d.size,
    finish: FINISH_IDS.includes(r.finish as Finish) ? (r.finish as Finish) : d.finish,
    duck: typeof r.duck === 'boolean' ? r.duck : d.duck,
    meanings: typeof r.meanings === 'boolean' ? r.meanings : d.meanings,
    sayIt: typeof r.sayIt === 'boolean' ? r.sayIt : d.sayIt,
    gain: knob(r.gain, d.gain),
    monitor: knob(r.monitor, d.monitor),
    micOn: typeof r.micOn === 'boolean' ? r.micOn : d.micOn,
    monitorHintSeen: typeof r.monitorHintSeen === 'boolean' ? r.monitorHintSeen : d.monitorHintSeen,
    pads: Array.isArray(r.pads) ? r.pads.filter((p) => p && typeof p.slot === 'number' && typeof p.bank === 'number') : d.pads,
    devices: { ...d.devices, ...r.devices },
  };
}

export function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: the session still works */
  }
}

/** Saves the finish without touching anything else (the landing page's finish rows). */
export function saveFinish(f: Finish) {
  save({ ...load(), finish: f });
}
