// Knob mappings, ducking and the "Too loud" rule (audio-engine.md, sections 8, 9 and 11).
import { describe, expect, it } from 'vitest';
import { cleanupParams, clipStep, duckStep, formatDuration, gainKnobDb, meterPosition, monitorKnobGain, recordingName, type DuckState } from '../src/engine/audio/micMath';

describe('gain knob', () => {
  it('maps 0..100 linearly onto -12..+24 dB', () => {
    expect(gainKnobDb(0)).toBe(-12);
    expect(gainKnobDb(100)).toBe(24);
    expect(gainKnobDb(50)).toBe(6);
  });
  it('reads 33 as about 0 dB', () => {
    expect(Math.abs(gainKnobDb(33))).toBeLessThan(0.2);
  });
  it('clamps out-of-range values', () => {
    expect(gainKnobDb(-5)).toBe(-12);
    expect(gainKnobDb(140)).toBe(24);
  });
});

describe('monitor knob', () => {
  it('is silent at 0 and 0 dB at 100', () => {
    expect(monitorKnobGain(0)).toBe(0);
    expect(monitorKnobGain(100)).toBe(1);
  });
  it('rises steadily', () => {
    expect(monitorKnobGain(50)).toBeGreaterThan(monitorKnobGain(25));
    expect(monitorKnobGain(50)).toBeLessThan(1);
  });
});

describe('clean-up knob', () => {
  it('bypasses everything at 0', () => {
    expect(cleanupParams(0)).toEqual({ highpass: false, wet: 0, compressor: null });
  });
  it('fades RNNoise in from 1 to 40 with a gentle compressor', () => {
    expect(cleanupParams(20)).toEqual({ highpass: true, wet: 0.5, compressor: { threshold: -18, ratio: 2, makeupDb: 0 } });
    expect(cleanupParams(40).wet).toBe(1);
  });
  it('tightens the compressor from 41 to 100', () => {
    expect(cleanupParams(100)).toEqual({ highpass: true, wet: 1, compressor: { threshold: -28, ratio: 4, makeupDb: 6 } });
    const mid = cleanupParams(70).compressor!;
    expect(mid.threshold).toBeCloseTo(-23, 5);
    expect(mid.ratio).toBeCloseTo(3, 5);
    expect(mid.makeupDb).toBeCloseTo(3, 5);
  });
});

describe('meter', () => {
  it('maps -60..0 dBFS onto 0..1', () => {
    expect(meterPosition(-60)).toBe(0);
    expect(meterPosition(-30)).toBe(0.5);
    expect(meterPosition(0)).toBe(1);
    expect(meterPosition(-90)).toBe(0);
    expect(meterPosition(3)).toBe(1);
  });
});

describe('ducking', () => {
  const quiet: DuckState = { ducked: false, quietSince: null };

  it('ducks as soon as the voice goes above -40 dBFS', () => {
    expect(duckStep(quiet, -30, 0, true)).toEqual({ state: { ducked: true, quietSince: null }, change: 'duck' });
  });

  it('waits 200 ms below the threshold before coming back', () => {
    let s: DuckState = { ducked: true, quietSince: null };
    let r = duckStep(s, -50, 1000, true);
    expect(r.change).toBeNull();
    s = r.state;
    r = duckStep(s, -50, 1180, true);
    expect(r.change).toBeNull();
    r = duckStep(r.state, -50, 1200, true);
    expect(r.change).toBe('release');
    expect(r.state.ducked).toBe(false);
  });

  it('a word in the gap restarts the hold', () => {
    let r = duckStep({ ducked: true, quietSince: null }, -50, 0, true);
    r = duckStep(r.state, -20, 150, true);
    expect(r.change).toBeNull();
    r = duckStep(r.state, -50, 200, true);
    r = duckStep(r.state, -50, 390, true);
    expect(r.change).toBeNull();
    r = duckStep(r.state, -50, 400, true);
    expect(r.change).toBe('release');
  });

  it('releases when ducking is turned off', () => {
    expect(duckStep({ ducked: true, quietSince: null }, -20, 0, false).change).toBe('release');
    expect(duckStep(quiet, -20, 0, false).change).toBeNull();
  });
});

describe('too loud', () => {
  it('shows after 200 ms above -1 dBFS, for 2 s', () => {
    let s = clipStep({ hotSince: null, showUntil: 0 }, -0.5, 1000);
    expect(s.showUntil).toBe(0);
    s = clipStep(s, -0.5, 1199);
    expect(s.showUntil).toBe(0);
    s = clipStep(s, -0.2, 1200);
    expect(s.showUntil).toBe(3200);
    s = clipStep(s, -6, 1300);
    expect(s.hotSince).toBeNull();
    expect(s.showUntil).toBe(3200);
  });
  it('a short peak doesn\'t count', () => {
    let s = clipStep({ hotSince: null, showUntil: 0 }, 0, 0);
    s = clipStep(s, -3, 100);
    s = clipStep(s, 0, 150);
    expect(clipStep(s, 0, 300).showUntil).toBe(0);
  });
});

describe('recorder', () => {
  it('formats the timer as HH:MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(768_900)).toBe('00:12:48');
    expect(formatDuration(3_726_000)).toBe('01:02:06');
  });
  it('names the file like the spec', () => {
    expect(recordingName('Cue', new Date(2026, 11, 2, 14, 30))).toBe('Cue 2026-12-02 14.30.webm');
  });
});
