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
  /** The music bus after ducking (the Desk's Music bed meter). */
  readonly musicAnalyser: AnalyserNode;
  /** The voice after its effect: mute and bleep cut it (section 11). */
  readonly micCut: GainNode;
  /** The cleaned-up natural voice for the call in Me only: cut by mute and bleep too. */
  readonly micCutClean: GainNode;
  readonly fxToCall: GainNode;
  readonly cleanToCall: GainNode;
  readonly monitorGain: GainNode;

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
    this.musicAnalyser = ctx.createAnalyser();
    this.musicAnalyser.fftSize = 1024;
    this.duckGain.connect(this.musicAnalyser);

    // The mic (section 2): its effect goes to every sum (the headphones through the monitor,
    // the call only when live); the clean voice goes to the call only in Me only.
    this.micCut = g();
    this.micCutClean = g();
    this.fxToCall = g(liveGains(false).fxToCall);
    this.cleanToCall = g(liveGains(false).cleanToCall);
    this.monitorGain = g(0);
    this.micCut.connect(this.monitorGain).connect(this.sums.headphones);
    this.micCut.connect(this.fxToCall).connect(this.sums.call);
    this.micCut.connect(this.sums.recording);
    this.micCutClean.connect(this.cleanToCall).connect(this.sums.call);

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
    const gains = liveGains(live);
    this.liveGate.gain.setTargetAtTime(gains.liveGate, t, RAMP / 3);
    this.fxToCall.gain.setTargetAtTime(gains.fxToCall, t, RAMP / 3);
    this.cleanToCall.gain.setTargetAtTime(gains.cleanToCall, t, RAMP / 3);
  }

  /** Mute (10 ms) and bleep (5 ms) cut the mic on every output, the monitor included. */
  setMicCut(cut: boolean, ramp: number) {
    const t = this.ctx.currentTime;
    for (const n of [this.micCut, this.micCutClean]) {
      n.gain.cancelScheduledValues(t);
      n.gain.setValueAtTime(n.gain.value, t);
      n.gain.linearRampToValueAtTime(cut ? 0 : 1, t + ramp);
    }
  }

  setOutput(sum: Sum, on: boolean) {
    this.sums[sum].gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, RAMP / 3);
  }
}
