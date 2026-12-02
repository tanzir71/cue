// Microphone (audio-engine.md, sections 8, 9 and 11): input, Gain, the Clean-up chain, the meter,
// ducking and the voices. Everything runs on this computer; nothing is uploaded.
import { signal } from '@preact/signals';
import { loadRnnoise, RnnoiseWorkletNode } from '@sapphi-red/web-noise-suppressor';
import rnnoiseWasm from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url';
import rnnoiseSimdWasm from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url';
import rnnoiseWorklet from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url';
import type { VoiceId } from '../../views/types';
import { ensure } from './engine';
import {
  cleanupParams,
  clipStep,
  dbToGain,
  DUCK_ATTACK_TC,
  DUCK_DEPTH_DB,
  DUCK_RELEASE_TC,
  duckStep,
  gainKnobDb,
  meterPosition,
  monitorKnobGain,
  type ClipState,
  type DuckState,
} from './micMath';
import { buildVoices, type VoiceRack } from './voices';
import meterWorklet from './worklets/meter.worklet.ts?worker&url';
import pitchWorklet from './worklets/pitch.worklet.ts?worker&url';

export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'none';

export const micState = signal<MicState>('off');
/** The device name, as the browser gives it. */
export const micLabel = signal('');
/** 0..1, -60 to 0 dBFS, instant attack and a 300 ms release. */
export const micLevel = signal(0);
/** "Too loud": the input clipped for 200 ms; shown for 2 s. */
export const tooLoud = signal(false);

const RAMP_TC = 0.02 / 3;
/** RNNoise's delay (measured by scripts/voices-loudness.mjs): the dry path waits as long so the two line up when mixed. */
const RNNOISE_DELAY = 992 / 48000;

interface Chain {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  input: GainNode;
  highpass: BiquadFilterNode;
  dry: GainNode;
  wet: GainNode;
  denoiser: RnnoiseWorkletNode | null;
  comp: DynamicsCompressorNode;
  makeup: GainNode;
  meter: AudioWorkletNode;
  rack: VoiceRack;
  sink: GainNode;
}

let chain: Chain | null = null;
let modules: Promise<ArrayBuffer | null> | null = null;
const settings = { gain: 33, cleanup: 60, monitor: 0, voice: 'natural' as VoiceId, duck: true };
let duck: DuckState = { ducked: false, quietSince: null };
let clip: ClipState = { hotSince: null, showUntil: 0 };
let lastMeter = 0;
let tooLoudTimer: ReturnType<typeof setTimeout> | undefined;

/** Loads the worklets once. Returns the RNNoise binary, or null if it can't load (clean-up then runs without it). */
function loadModules(ctx: AudioContext): Promise<ArrayBuffer | null> {
  if (!modules) {
    modules = Promise.all([ctx.audioWorklet.addModule(meterWorklet), ctx.audioWorklet.addModule(pitchWorklet)]).then(() =>
      Promise.all([ctx.audioWorklet.addModule(rnnoiseWorklet), loadRnnoise({ url: rnnoiseWasm, simdUrl: rnnoiseSimdWasm })])
        .then(([, wasm]) => wasm)
        .catch(() => null),
    );
    modules.catch(() => (modules = null));
  }
  return modules;
}

function limiter(ctx: AudioContext) {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -1;
  c.knee.value = 0;
  c.ratio.value = 20;
  c.attack.value = 0.001;
  c.release.value = 0.05;
  return c;
}

function applyGain() {
  if (!chain) return;
  const t = chain.input.context.currentTime;
  chain.input.gain.setTargetAtTime(dbToGain(gainKnobDb(settings.gain)), t, RAMP_TC);
}

function applyCleanup() {
  if (!chain) return;
  const t = chain.input.context.currentTime;
  const p = cleanupParams(settings.cleanup);
  // "Bypassed" high-pass: moved down to 10 Hz, below anything a mic picks up.
  chain.highpass.frequency.setTargetAtTime(p.highpass ? 80 : 10, t, RAMP_TC);
  const wet = chain.denoiser ? p.wet : 0;
  chain.wet.gain.setTargetAtTime(wet, t, RAMP_TC);
  chain.dry.gain.setTargetAtTime(1 - wet, t, RAMP_TC);
  const c = p.compressor ?? { threshold: 0, ratio: 1, makeupDb: 0 };
  chain.comp.threshold.setTargetAtTime(c.threshold, t, RAMP_TC);
  chain.comp.ratio.setTargetAtTime(c.ratio, t, RAMP_TC);
  chain.makeup.gain.setTargetAtTime(dbToGain(c.makeupDb), t, RAMP_TC);
}

function applyMonitor() {
  const { graph, ctx } = ensure();
  graph.monitorGain.gain.setTargetAtTime(chain ? monitorKnobGain(settings.monitor) : 0, ctx.currentTime, RAMP_TC);
}

function onMeter(rmsDb: number, peakDb: number) {
  const now = performance.now();
  const dt = lastMeter ? Math.min(0.1, (now - lastMeter) / 1000) : 0.02;
  lastMeter = now;
  // Instant attack, 300 ms release.
  const target = meterPosition(rmsDb);
  const next = Math.max(target, micLevel.value - dt / 0.3);
  if (Math.abs(next - micLevel.value) > 0.002) micLevel.value = next;

  clip = clipStep(clip, peakDb, now);
  const loud = now < clip.showUntil;
  if (loud !== tooLoud.value) tooLoud.value = loud;
  if (loud) {
    clearTimeout(tooLoudTimer);
    tooLoudTimer = setTimeout(() => (tooLoud.value = performance.now() < clip.showUntil), clip.showUntil - now + 10);
  }

  const step = duckStep(duck, rmsDb, now, settings.duck);
  duck = step.state;
  if (step.change) {
    const { graph, ctx } = ensure();
    const g = graph.duckGain.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setTargetAtTime(step.change === 'duck' ? dbToGain(DUCK_DEPTH_DB) : 1, ctx.currentTime, step.change === 'duck' ? DUCK_ATTACK_TC : DUCK_RELEASE_TC);
  }
}

function constraints(deviceId: string): MediaStreamConstraints {
  return {
    audio: {
      deviceId: deviceId ? { exact: deviceId } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  };
}

async function open(deviceId: string): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints(deviceId));
  } catch (e) {
    // The saved mic is gone: use the default one instead.
    if (deviceId && (e as DOMException).name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia(constraints(''));
    throw e;
  }
}

/** Turns the mic on (call from a press: it also unlocks audio). */
export async function startMic(deviceId = ''): Promise<MicState> {
  const { ctx, graph } = ensure();
  if (micState.value === 'starting') return 'starting';
  micState.value = 'starting';
  let stream: MediaStream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no mic'), { name: 'NotFoundError' });
    stream = await open(deviceId);
  } catch (e) {
    const name = (e as DOMException).name;
    micState.value = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'none';
    return micState.value;
  }
  stopMic(false);
  const wasm = await loadModules(ctx).catch(() => null);

  const g = (v = 1) => {
    const n = ctx.createGain();
    n.gain.value = v;
    return n;
  };
  const source = ctx.createMediaStreamSource(stream);
  const input = g(dbToGain(gainKnobDb(settings.gain)));
  const meter = new AudioWorkletNode(ctx, 'cue-meter', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
  meter.port.onmessage = (e: MessageEvent<{ rms: number; peak: number }>) => onMeter(e.data.rms, e.data.peak);
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 80;
  highpass.Q.value = 0.7;
  const dry = g(1);
  const wet = g(0);
  const delay = ctx.createDelay(0.05);
  delay.delayTime.value = RNNOISE_DELAY;
  let denoiser: RnnoiseWorkletNode | null = null;
  if (wasm) {
    try {
      denoiser = new RnnoiseWorkletNode(ctx, { wasmBinary: wasm, maxChannels: 1 });
    } catch {
      denoiser = null;
    }
  }
  const mix = g();
  const comp = ctx.createDynamicsCompressor();
  comp.knee.value = 6;
  comp.attack.value = 0.005;
  comp.release.value = 0.12;
  const makeup = g();
  const clean = limiter(ctx);

  // gain → meter (passes through) → high-pass → dry/wet RNNoise → compressor → makeup → limiter
  source.connect(input).connect(meter).connect(highpass);
  highpass.connect(delay).connect(dry).connect(mix);
  if (denoiser) highpass.connect(denoiser).connect(wet).connect(mix);
  mix.connect(comp).connect(makeup).connect(clean);

  // The clean voice goes to the call in Me only; the voice effect goes everywhere else.
  clean.connect(graph.micCutClean);
  const sink = g();
  sink.connect(graph.micCut);
  const rack = buildVoices(ctx, clean, sink, settings.voice);

  chain = { stream, source, input, highpass, dry, wet, denoiser, comp, makeup, meter, rack, sink };
  applyCleanup();
  applyMonitor();
  micLabel.value = stream.getAudioTracks()[0]?.label ?? '';
  stream.getAudioTracks()[0]?.addEventListener('ended', () => {
    // Unplugged: back to the first-run state.
    if (chain?.stream === stream) stopMic();
  });
  micState.value = 'on';
  return 'on';
}

/** Turns the mic off and releases the device. */
export function stopMic(resetState = true) {
  const c = chain;
  chain = null;
  if (c) {
    c.stream.getTracks().forEach((t) => t.stop());
    c.meter.port.onmessage = null;
    for (const n of [c.source, c.input, c.meter, c.sink]) n.disconnect();
    c.rack.dispose();
    c.denoiser?.destroy();
  }
  micLevel.value = 0;
  tooLoud.value = false;
  if (duck.ducked) {
    const { graph, ctx } = ensure();
    graph.duckGain.gain.setTargetAtTime(1, ctx.currentTime, DUCK_RELEASE_TC);
  }
  duck = { ducked: false, quietSince: null };
  if (resetState) micState.value = 'off';
  if (c) applyMonitor();
}

export function setMicGain(v: number) {
  settings.gain = v;
  applyGain();
}
export function setCleanup(v: number) {
  settings.cleanup = v;
  applyCleanup();
}
export function setMonitor(v: number) {
  settings.monitor = v;
  if (chain) applyMonitor();
}
export function setVoice(v: VoiceId) {
  settings.voice = v;
  chain?.rack.select(v);
}
export function setDuck(on: boolean) {
  settings.duck = on;
  if (!on && duck.ducked) {
    const step = duckStep(duck, -120, performance.now(), false);
    duck = step.state;
    const { graph, ctx } = ensure();
    graph.duckGain.gain.setTargetAtTime(1, ctx.currentTime, DUCK_RELEASE_TC);
  }
}

/** Seeds the settings before the mic starts (from the saved context). */
export function configureMic(s: Partial<typeof settings>) {
  Object.assign(settings, s);
}
