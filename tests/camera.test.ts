// M5: moments, the compositor's maths, the OBS link's pure parts and the new saved settings.
import { beforeEach, describe, expect, it } from 'vitest';
import { BACKOFF_S, backoffMs, MAX_SCENES, readTrigger, sceneNames } from '../src/engine/obs/obs';
import { BLUR_RADIUS, coverCrop, gaussian, needsMask } from '../src/engine/video/compositor';
import {
  CONFETTI_MS,
  CONFETTI_PIECES,
  CONFETTI_STILL_MS,
  TIME_UP_MS,
  TIMER_MS,
  confettiAt,
  fireConfetti,
  frameAt,
  hasMoments,
  hexToRgb,
  momentsOff,
  settle,
  timerDone,
  timerText,
} from '../src/engine/video/moments';
import { KEY, load, OBS_ADDRESS } from '../src/state/persist';

const tag = { name: 'Maya Okafor', role: 'Host, The Side Desk' };

describe('5-minute timer', () => {
  it('counts down from 5:00 and shows Time at the end', () => {
    expect(timerText(0)).toBe('5:00');
    expect(timerText(1)).toBe('5:00');
    expect(timerText(1000)).toBe('4:59');
    expect(timerText(TIMER_MS - 1000)).toBe('0:01');
    expect(timerText(TIMER_MS - 1)).toBe('0:01');
    expect(timerText(TIMER_MS)).toBe('Time');
  });
  it('turns itself off 10 s after Time', () => {
    expect(timerDone(TIMER_MS + TIME_UP_MS - 1)).toBe(false);
    expect(timerDone(TIMER_MS + TIME_UP_MS)).toBe(true);
    const s = { ...momentsOff(), timerAt: 0 };
    expect(settle(s, TIMER_MS)).toBe(s);
    expect(settle(s, TIMER_MS + TIME_UP_MS).timerAt).toBeNull();
  });
});

describe('moments', () => {
  it('draws nothing when everything is off', () => {
    const f = frameAt(momentsOff(), 0, tag, 'Cue');
    expect(hasMoments(f)).toBe(false);
  });
  it('shows the name tag only with a name or a role', () => {
    const s = { ...momentsOff(), nametag: true };
    expect(frameAt(s, 0, tag, 'Cue').nametag).toEqual(tag);
    expect(frameAt(s, 0, { name: '', role: '' }, 'Cue').nametag).toBeNull();
  });
  it('puts the name tag name on the Be right back card', () => {
    const f = frameAt({ ...momentsOff(), brb: true }, 0, tag, 'Cue');
    expect(f.brb).toEqual({ name: 'Maya Okafor' });
  });
  it('bursts confetti for 2.5 s, or flashes the name tag for 1 s with reduced motion', () => {
    const burst = fireConfetti(momentsOff(), 100, false);
    expect(frameAt(burst, 100 + CONFETTI_MS - 1, tag, 'Cue').confetti).toBe(CONFETTI_MS - 1);
    expect(frameAt(burst, 100 + CONFETTI_MS, tag, 'Cue').confetti).toBeNull();
    expect(settle(burst, 100 + CONFETTI_MS).confettiAt).toBeNull();
    const still = fireConfetti(momentsOff(), 100, true);
    expect(still.confettiAt).toBeNull();
    expect(frameAt(still, 100 + CONFETTI_STILL_MS - 1, tag, 'Cue').nametag).toEqual(tag);
    expect(frameAt(still, 100 + CONFETTI_STILL_MS, tag, 'Cue').nametag).toBeNull();
  });
  it('drops 120 pieces from the top edge, the same burst every time, in four colours', () => {
    const start = confettiAt(0);
    expect(start).toHaveLength(CONFETTI_PIECES);
    expect(start.every((p) => p.y < 0)).toBe(true);
    expect(confettiAt(900)).toEqual(confettiAt(900));
    expect(new Set(start.map((p) => p.color))).toEqual(new Set([0, 1, 2, 3]));
    // Gravity: pieces are lower later on.
    const later = confettiAt(1500);
    expect(later.filter((p, i) => p.y > start[i]!.y).length).toBeGreaterThan(CONFETTI_PIECES * 0.9);
  });
  it('reads token colours for the backdrop', () => {
    expect(hexToRgb('#2b3bd4')).toEqual([0x2b / 255, 0x3b / 255, 0xd4 / 255]);
    expect(hexToRgb('nope')).toEqual([0, 0, 0]);
  });
});

describe('compositor', () => {
  it('crops any camera to cover 16:9', () => {
    expect(coverCrop(1280, 720)).toEqual([0, 0, 1, 1]);
    const [x, y, w, h] = coverCrop(640, 480);
    expect(x).toBe(0);
    expect(w).toBe(1);
    expect(h).toBeCloseTo(0.75);
    expect(y).toBeCloseTo(0.125);
    const wide = coverCrop(2560, 720);
    expect(wide[2]).toBeCloseTo(0.5);
    expect(wide[0]).toBeCloseTo(0.25);
  });
  it('blurs with normalised Gaussian weights', () => {
    const w = gaussian(BLUR_RADIUS / 2);
    expect(w).toHaveLength(BLUR_RADIUS / 2 + 1);
    expect(w[0]! + 2 * w.slice(1).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(w[0]).toBeGreaterThan(w[w.length - 1]!);
  });
  it('segments only for Blur and Backdrop', () => {
    expect(['natural', 'soft', 'blur', 'backdrop'].filter((l) => needsMask(l as never))).toEqual(['blur', 'backdrop']);
  });
});

describe('OBS link', () => {
  it('lists scenes as OBS shows them, top first, up to 14', () => {
    const scenes = Array.from({ length: 16 }, (_, i) => ({ sceneName: `S${i}`, sceneIndex: i }));
    const names = sceneNames(scenes);
    expect(names).toHaveLength(MAX_SCENES);
    expect(names[0]).toBe('S15');
    expect(sceneNames([{ sceneName: 'Live', sceneIndex: 0 }, { sceneName: 'Starting', sceneIndex: 1 }])).toEqual(['Starting', 'Live']);
  });
  it('backs off 2, 5, 10, then every 30 s', () => {
    expect(BACKOFF_S).toEqual([2, 5, 10, 30]);
    expect([0, 1, 2, 3, 4, 9].map(backoffMs)).toEqual([2000, 5000, 10000, 30000, 30000, 30000]);
  });
  it('reads the console’s triggers and ignores anything else', () => {
    expect(readTrigger({ app: 'cue', v: 1, type: 'pad', id: 'applause', on: true })).toEqual({ app: 'cue', v: 1, type: 'pad', id: 'applause', on: true });
    expect(readTrigger({ eventData: { app: 'cue', v: 1, type: 'stop' } })).toEqual({ app: 'cue', v: 1, type: 'stop' });
    expect(readTrigger({ app: 'cue', v: 1, type: 'phrase', id: 'ar-ala-rasi', lang: 'ar' })?.type).toBe('phrase');
    expect(readTrigger({ app: 'cue', v: 1, type: 'moment', id: 'brb', on: false, name: 'Maya' })).toMatchObject({ id: 'brb', on: false, name: 'Maya' });
    expect(readTrigger({ app: 'other', v: 1, type: 'stop' })).toBeNull();
    expect(readTrigger({ app: 'cue', v: 2, type: 'stop' })).toBeNull();
    expect(readTrigger({ app: 'cue', v: 1, type: 'moment', id: 'fireworks' })).toBeNull();
    expect(readTrigger(null)).toBeNull();
  });
});

describe('saved Desk settings', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
  });
  it('starts with the camera off, Your name, and OBS on its default address', () => {
    const s = load();
    expect(s.cameraOn).toBe(false);
    expect(s.nameTag).toEqual({ name: 'Your name', role: '' });
    expect(s.obs).toEqual({ address: OBS_ADDRESS, password: '', auto: false });
    expect(s.contexts.standup.look).toBe('natural');
    expect(s.contexts.standup.outputs.obs).toBe(false);
  });
  it('keeps valid values and drops broken ones', () => {
    store.set(
      KEY,
      JSON.stringify({ v: 1, cameraOn: true, nameTag: { name: 'Maya', role: 7 }, obs: { address: '', password: 'x', auto: true }, contexts: { stream: { look: 'sepia', bank: 3 }, podcast: { look: 'blur', bank: 9 } } }),
    );
    const s = load();
    expect(s.cameraOn).toBe(true);
    expect(s.nameTag).toEqual({ name: 'Maya', role: '' });
    expect(s.obs).toEqual({ address: OBS_ADDRESS, password: 'x', auto: true });
    expect(s.contexts.stream.look).toBe('natural');
    expect(s.contexts.stream.bank).toBe(3);
    expect(s.contexts.podcast.look).toBe('blur');
    expect(s.contexts.podcast.bank).toBe(0);
  });
});
