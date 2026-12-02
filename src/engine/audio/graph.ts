// Buses and routing (audio-engine.md, section 2). routing.ts holds the same matrix as a pure function.
import { liveGains, type Sum } from './routing';

export type EffectBus = 'padsCall' | 'padsLocal' | 'music' | 'phrases' | 'bleep';

const RAMP = 0.02;

function limiter(ctx: AudioContext) {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -1;
  c.knee.value = 0;
  c.ratio.value = 20;
  c.attack.value = 0.001;
  c.release.value = 0.05;
  return c;
}

export class Graph {
  readonly buses: Record<EffectBus, GainNode>;
  readonly duckGain: GainNode;
  /** The output toggle at the start of each sum. */
  readonly sums: Record<Sum, GainNode>;
  readonly liveGate: GainNode;
  readonly callDest: MediaStreamAudioDestinationNode;
  readonly recDest: MediaStreamAudioDestinationNode;
  readonly analyser: AnalyserNode;

  constructor(readonly ctx: AudioContext) {
    const g = (v = 1) => {
      const n = ctx.createGain();
      n.gain.value = v;
      return n;
    };
    this.buses = { padsCall: g(), padsLocal: g(), music: g(), phrases: g(), bleep: g() };
    this.duckGain = g();
    this.sums = { headphones: g(), call: g(), recording: g() };
    this.liveGate = g(0);
    this.callDest = ctx.createMediaStreamDestination();
    this.recDest = ctx.createMediaStreamDestination();

    const hpLimit = limiter(ctx);
    const callLimit = limiter(ctx);
    const recLimit = limiter(ctx);
    this.sums.headphones.connect(hpLimit).connect(ctx.destination);
    this.sums.call.connect(callLimit).connect(this.callDest);
    this.sums.recording.connect(recLimit).connect(this.recDest);
    this.liveGate.connect(this.sums.call);

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    hpLimit.connect(this.analyser);

    const { padsCall, padsLocal, music, phrases, bleep } = this.buses;
    music.connect(this.duckGain);
    for (const src of [padsCall, this.duckGain, phrases, bleep]) {
      src.connect(this.sums.headphones);
      src.connect(this.liveGate);
      src.connect(this.sums.recording);
    }
    // Pads that aren't allowed in calls never touch the live gate.
    padsLocal.connect(this.sums.headphones);
    padsLocal.connect(this.sums.recording);
  }

  setLive(live: boolean) {
    const t = this.ctx.currentTime;
    this.liveGate.gain.setTargetAtTime(liveGains(live).liveGate, t, RAMP / 3);
  }

  setOutput(sum: Sum, on: boolean) {
    this.sums[sum].gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, RAMP / 3);
  }
}
