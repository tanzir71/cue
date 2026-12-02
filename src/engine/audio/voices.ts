// Voice chains (audio-engine.md, section 10). All six stay built; switching crossfades over 30 ms.
// The pitch worklet must be loaded (ctx.audioWorklet.addModule) before buildVoices runs.
import type { VoiceId } from '../../views/types';
import { dbToGain } from './micMath';

export const VOICE_IDS: VoiceId[] = ['natural', 'deep', 'bright', 'robot', 'radio', 'cave'];
const XFADE_TC = 0.01; // about 30 ms to settle

/**
 * Level trims so each voice sounds as loud as Natural (within 1 dB). Measured on speech clips
 * through the real chains (scripts/voices-loudness.mjs); update them if a chain changes.
 */
export const VOICE_TRIM_DB: Record<VoiceId, number> = { natural: 0, deep: 1.1, bright: 1.2, robot: 3.4, radio: -9.2, cave: 3.5 };

function softClipCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / norm;
  }
  return curve;
}

/** Stereo noise under an exponential decay to -60 dB over 2.8 s, after 30 ms of silence. */
export function caveImpulse(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const pre = Math.round(0.03 * sr);
  const tail = Math.round(2.8 * sr);
  const b = ctx.createBuffer(2, pre + tail, sr);
  // A seeded generator keeps the room the same every time.
  let seed = 0x9e3779b9;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < tail; i++) d[pre + i] = (rand() * 2 - 1) * Math.exp((-6.9 * i) / tail);
  }
  return b;
}

function chain(ctx: BaseAudioContext, id: VoiceId, input: AudioNode, sources: AudioScheduledSourceNode[]): AudioNode {
  const g = (v = 1) => {
    const n = ctx.createGain();
    n.gain.value = v;
    return n;
  };
  const filter = (type: BiquadFilterType, frequency: number, Q = 0.7, gain = 0) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.gain.value = gain;
    return f;
  };
  switch (id) {
    case 'natural':
      return input.connect(g());
    case 'deep':
    case 'bright': {
      const ratio = Math.pow(2, (id === 'deep' ? -4 : 4) / 12);
      const shifter = new AudioWorkletNode(ctx, 'cue-pitch', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { ratio } });
      return input.connect(shifter);
    }
    case 'robot': {
      // Ring modulation: the input through a gain whose gain is a 45 Hz sine.
      const ring = g(0);
      const osc = ctx.createOscillator();
      osc.frequency.value = 45;
      osc.connect(ring.gain);
      osc.start();
      sources.push(osc);
      input.connect(ring);
      // A 10 ms comb: a delay fed back on itself.
      const comb = ctx.createDelay(0.05);
      comb.delayTime.value = 0.01;
      const feedback = g(0.55);
      const combIn = g();
      input.connect(combIn);
      combIn.connect(comb);
      comb.connect(feedback).connect(comb);
      const mix = g();
      ring.connect(g(0.7)).connect(mix);
      comb.connect(g(0.3)).connect(mix);
      return mix.connect(filter('highpass', 150));
    }
    case 'radio': {
      const shaper = ctx.createWaveShaper();
      shaper.curve = softClipCurve(3);
      shaper.oversample = '2x';
      return input
        .connect(filter('highpass', 400))
        .connect(filter('lowpass', 3000))
        .connect(filter('peaking', 1500, 1, 6))
        .connect(g(1.6))
        .connect(shaper);
    }
    case 'cave': {
      const conv = ctx.createConvolver();
      conv.normalize = true;
      conv.buffer = caveImpulse(ctx);
      const mix = g();
      input.connect(g(0.65)).connect(mix);
      input.connect(conv).connect(g(0.35)).connect(mix);
      return mix;
    }
  }
}

export interface VoiceRack {
  /** Crossfades to a voice over about 30 ms. */
  select(id: VoiceId): void;
  /** Stops the rack's oscillators and unplugs it (when the mic stops or changes). */
  dispose(): void;
}

/** Builds every voice from `input` into `output`; only the selected one is heard. */
export function buildVoices(ctx: BaseAudioContext, input: AudioNode, output: AudioNode, initial: VoiceId): VoiceRack {
  const gates = new Map<VoiceId, GainNode>();
  const sources: AudioScheduledSourceNode[] = [];
  for (const id of VOICE_IDS) {
    const trim = ctx.createGain();
    trim.gain.value = dbToGain(VOICE_TRIM_DB[id]);
    const gate = ctx.createGain();
    gate.gain.value = id === initial ? 1 : 0;
    chain(ctx, id, input, sources).connect(trim).connect(gate).connect(output);
    gates.set(id, gate);
  }
  return {
    select(id) {
      const t = ctx.currentTime;
      for (const [v, gate] of gates) {
        gate.gain.cancelScheduledValues(t);
        gate.gain.setTargetAtTime(v === id ? 1 : 0, t, XFADE_TC);
      }
    },
    dispose() {
      for (const s of sources) s.stop();
      for (const gate of gates.values()) gate.disconnect();
    },
  };
}
