import { describe, expect, it } from 'vitest';
import { FADE, padAction, padBus, volumeGain } from '../src/engine/audio/padModes';
import { liveGains, reaches, type Bus, type RoutingState, type Sum } from '../src/engine/audio/routing';
import { tapOrHold } from '../src/engine/audio/tapHold';

const all = { headphones: true, call: true, recording: true };
const meOnly: RoutingState = { live: false, outputs: all };
const live: RoutingState = { live: true, outputs: all };

describe('live switch gain matrix', () => {
  const effects: Bus[] = ['padsCall', 'music', 'phrases', 'bleep'];
  it('Me only keeps pads, music, phrases and the bleep off the call', () => {
    for (const b of effects) {
      expect(reaches(b, 'headphones', meOnly)).toBe(true);
      expect(reaches(b, 'recording', meOnly)).toBe(true);
      expect(reaches(b, 'call', meOnly)).toBe(false);
    }
  });
  it('Live sends them to the call too', () => {
    for (const b of effects) expect(reaches(b, 'call', live)).toBe(true);
  });
  it('pads not allowed in calls never reach the call', () => {
    expect(reaches('padsLocal', 'call', live)).toBe(false);
    expect(reaches('padsLocal', 'headphones', live)).toBe(true);
    expect(reaches('padsLocal', 'recording', live)).toBe(true);
  });
  it('the call hears the clean voice in Me only and the chosen voice when Live', () => {
    expect(reaches('micClean', 'call', meOnly)).toBe(true);
    expect(reaches('micFx', 'call', meOnly)).toBe(false);
    expect(reaches('micClean', 'call', live)).toBe(false);
    expect(reaches('micFx', 'call', live)).toBe(true);
    expect(reaches('micFx', 'recording', meOnly)).toBe(true);
    expect(reaches('micFx', 'headphones', meOnly)).toBe(false);
    expect(reaches('micFx', 'headphones', { ...meOnly, monitor: true })).toBe(true);
  });
  it('an output toggle that is off silences its sum', () => {
    const noCall: RoutingState = { live: true, outputs: { ...all, call: false } };
    const buses: Bus[] = ['padsCall', 'padsLocal', 'music', 'phrases', 'bleep', 'micFx', 'micClean'];
    for (const b of buses) expect(reaches(b, 'call', noCall)).toBe(false);
    const sums: Sum[] = ['headphones', 'recording'];
    for (const s of sums) expect(reaches('padsCall', s, noCall)).toBe(true);
  });
  it('live gains are complementary for the two mic paths', () => {
    expect(liveGains(false)).toEqual({ liveGate: 0, fxToCall: 0, cleanToCall: 1 });
    expect(liveGains(true)).toEqual({ liveGate: 1, fxToCall: 1, cleanToCall: 0 });
  });
});

describe('pad modes', () => {
  it('one-shot restarts with a 10 ms fade', () => {
    expect(padAction('oneshot', false, 'down')).toEqual({ do: 'start' });
    expect(padAction('oneshot', true, 'down')).toEqual({ do: 'restart', fade: FADE.restart });
    expect(padAction('oneshot', true, 'up')).toEqual({ do: 'none' });
  });
  it('loop starts on a tap and stops on the next with 40 ms', () => {
    expect(padAction('loop', false, 'down')).toEqual({ do: 'start' });
    expect(padAction('loop', true, 'down')).toEqual({ do: 'stop', fade: 0.04 });
    expect(padAction('loop', true, 'up')).toEqual({ do: 'none' });
  });
  it('hold plays while held and fades over 30 ms on release', () => {
    expect(padAction('hold', false, 'down')).toEqual({ do: 'start' });
    expect(padAction('hold', true, 'up')).toEqual({ do: 'stop', fade: 0.03 });
    expect(padAction('hold', false, 'up')).toEqual({ do: 'none' });
  });
  it('toggle stops on the second tap', () => {
    expect(padAction('toggle', false, 'down')).toEqual({ do: 'start' });
    expect(padAction('toggle', true, 'down').do).toBe('stop');
  });
  it('routes loops to music and the rest by Allowed in calls', () => {
    expect(padBus('loop', true)).toBe('music');
    expect(padBus('loop', false)).toBe('music');
    expect(padBus('oneshot', true)).toBe('padsCall');
    expect(padBus('hold', false)).toBe('padsLocal');
  });
  it('maps volume as a square law', () => {
    expect(volumeGain(100)).toBe(1);
    expect(volumeGain(50)).toBeCloseTo(0.25);
    expect(volumeGain(0)).toBe(0);
    expect(volumeGain(140)).toBe(1);
  });
});

describe('tap or hold', () => {
  it('holds after more than 250 ms', () => {
    expect(tapOrHold(0, 120)).toBe('tap');
    expect(tapOrHold(0, 250)).toBe('tap');
    expect(tapOrHold(0, 251)).toBe('hold');
  });
});
