// What a press or release does to a pad, by play mode (audio-engine.md, section 4). Pure.
import type { PadMode } from '../../content/factory';

export type PadEvent = 'down' | 'up';
export type PadAction = { do: 'start' } | { do: 'restart'; fade: number } | { do: 'stop'; fade: number } | { do: 'none' };

/** Fades in seconds. */
export const FADE = { restart: 0.01, loopStop: 0.04, holdRelease: 0.03, toggleStop: 0.02, stopAll: 0.04, phrase: 0.02 } as const;

export function padAction(mode: PadMode, playing: boolean, ev: PadEvent): PadAction {
  switch (mode) {
    case 'oneshot':
      if (ev === 'up') return { do: 'none' };
      return playing ? { do: 'restart', fade: FADE.restart } : { do: 'start' };
    case 'loop':
      if (ev === 'up') return { do: 'none' };
      return playing ? { do: 'stop', fade: FADE.loopStop } : { do: 'start' };
    case 'hold':
      if (ev === 'up') return playing ? { do: 'stop', fade: FADE.holdRelease } : { do: 'none' };
      return playing ? { do: 'restart', fade: FADE.restart } : { do: 'start' };
    case 'toggle':
      if (ev === 'up') return { do: 'none' };
      return playing ? { do: 'stop', fade: FADE.toggleStop } : { do: 'start' };
  }
}

/** Loop pads go to the music bus; the rest to padsCall or padsLocal. */
export function padBus(mode: PadMode, allowInCalls: boolean): 'music' | 'padsCall' | 'padsLocal' {
  if (mode === 'loop') return 'music';
  return allowInCalls ? 'padsCall' : 'padsLocal';
}

/** Pad volume knob (0..100) to gain. */
export const volumeGain = (v: number) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 2);
