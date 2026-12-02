// Which bus reaches which output (audio-engine.md, section 2). Pure, so it can be tested; graph.ts
// builds the real nodes to match.

export type Bus = 'padsCall' | 'padsLocal' | 'music' | 'phrases' | 'bleep' | 'micFx' | 'micClean';
export type Sum = 'headphones' | 'call' | 'recording';

export interface RoutingState {
  live: boolean;
  /** Output toggles (the Desk footer). Every one is on in the Pill and the Deck. */
  outputs: Record<Sum, boolean>;
  /** Monitor knob above 0 (M4). */
  monitor?: boolean;
}

/** Gains of the three nodes the live switch drives. */
export function liveGains(live: boolean) {
  return { liveGate: live ? 1 : 0, fxToCall: live ? 1 : 0, cleanToCall: live ? 0 : 1 };
}

/** True when sound on `bus` is heard on `sum`. */
export function reaches(bus: Bus, sum: Sum, s: RoutingState): boolean {
  if (!s.outputs[sum]) return false;
  const gate = liveGains(s.live);
  switch (bus) {
    case 'padsLocal':
      return sum !== 'call';
    case 'padsCall':
    case 'music':
    case 'phrases':
    case 'bleep':
      return sum === 'call' ? gate.liveGate === 1 : true;
    case 'micFx':
      if (sum === 'headphones') return !!s.monitor;
      if (sum === 'call') return gate.fxToCall === 1;
      return true;
    case 'micClean':
      return sum === 'call' && gate.cleanToCall === 1;
  }
}
