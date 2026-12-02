// Factory sounds: rendered once, on demand or at idle time, in an OfflineAudioContext (no user
// gesture needed), then shared by every AudioContext at 48 kHz.
import type { FactorySoundId } from '../../../content/factory';
import * as r from './recipes';
import { normalise } from './tools';

const RECIPES: Record<FactorySoundId, () => Promise<AudioBuffer>> = {
  intro: r.intro,
  outro: r.outro,
  'ad-break': r.adBreak,
  stinger: r.stinger,
  applause: r.applause,
  rimshot: r.rimshot,
  airhorn: r.airhorn,
  crickets: r.crickets,
  'ta-da': r.taDa,
  'womp-womp': r.wompWomp,
  'drum-roll': r.drumRoll,
  'record-scratch': r.recordScratch,
  'lofi-bed': r.lofiBed,
  tension: r.tension,
  'hold-music': r.holdMusic,
};

export const FACTORY_IDS = Object.keys(RECIPES) as FactorySoundId[];

const cache = new Map<FactorySoundId, Promise<AudioBuffer>>();

export function isFactoryId(id: string): id is FactorySoundId {
  return id in RECIPES;
}

export function factoryBuffer(id: FactorySoundId): Promise<AudioBuffer> {
  let p = cache.get(id);
  if (!p) {
    p = RECIPES[id]().then((b) => normalise(b, -3));
    cache.set(id, p);
  }
  return p;
}

/** Renders the given sounds one at a time in idle periods, so the first press is instant. */
export function prerender(ids: FactorySoundId[] = FACTORY_IDS) {
  const queue = ids.filter((id) => !cache.has(id));
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 50));
  const next = () => {
    const id = queue.shift();
    if (!id) return;
    factoryBuffer(id).then(() => idle(next), () => idle(next));
  };
  idle(next);
}
