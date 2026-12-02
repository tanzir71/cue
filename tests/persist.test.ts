import { beforeEach, describe, expect, it } from 'vitest';
import { defaults, KEY, load, saveFinish } from '../src/state/persist';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
});

describe('cue.v1', () => {
  it('starts with the factory pads in bank A, Stand-up, the Deck and Cobalt', () => {
    const s = load();
    expect(s.context).toBe('standup');
    expect(s.size).toBe('deck');
    expect(s.finish).toBe('cobalt');
    expect(s.pads).toHaveLength(15);
    expect(s.pads.every((p) => p.bank === 0 && p.allowInCalls)).toBe(true);
    expect(s.pads.find((p) => p.slot === 12)?.mode).toBe('loop');
  });
  it('keeps valid saved values and fills gaps from the defaults', () => {
    store.set(KEY, JSON.stringify({ v: 1, context: 'podcast', finish: 'graphite', size: 'banana', contexts: { podcast: { bank: 2 } } }));
    const s = load();
    expect(s.context).toBe('podcast');
    expect(s.finish).toBe('graphite');
    expect(s.size).toBe('deck');
    expect(s.contexts.podcast.bank).toBe(2);
    expect(s.contexts.podcast.outputs.headphones).toBe(true);
    expect(s.pads).toHaveLength(15);
  });
  it('ignores broken or unknown data', () => {
    store.set(KEY, '{nope');
    expect(load()).toEqual(defaults());
    store.set(KEY, JSON.stringify({ v: 2 }));
    expect(load()).toEqual(defaults());
  });
  it('saves a finish from the landing page without touching the rest', () => {
    store.set(KEY, JSON.stringify({ ...defaults(), context: 'stream' }));
    saveFinish('putty');
    const s = load();
    expect(s.finish).toBe('putty');
    expect(s.context).toBe('stream');
  });
});
