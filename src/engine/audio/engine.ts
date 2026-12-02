// The audio engine: one AudioContext, created on the first gesture (audio-engine.md, sections 1 to 6).
// No UI imports. The UI calls these functions and reads the signals.
import { signal } from '@preact/signals';
import type { PadMode } from '../../content/factory';
import { sounds } from '../../state/idb';
import { factoryBuffer, isFactoryId } from './factory';
import { SR } from './factory/tools';
import { Graph, type EffectBus } from './graph';
import { FADE, padAction, padBus, volumeGain } from './padModes';
import type { Sum } from './routing';

export interface PadPlay {
  id: string;
  /** `factory:<id>` or `user:<id>` */
  source: string;
  mode: PadMode;
  volume: number;
  allowInCalls: boolean;
}

interface Voice {
  padId: string;
  source: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  duration: number;
  loop: boolean;
  oneshot: boolean;
  phrase: boolean;
  stopping: boolean;
  state: 'playing' | 'looping';
}

const MAX_VOICES = 24;
const BLEEP_LEVEL = Math.pow(10, -14 / 20);

/** Pads that are sounding: `playing`, or `looping` for loop-mode pads. */
export const playing = signal<Record<string, 'playing' | 'looping'>>({});
/** Output level of the headphones mix, 0..1 (-60 to 0 dBFS). */
export const level = signal(0);
/** Level of the music bus after ducking, 0..1 (the Desk's Music bed meter). */
export const musicLevel = signal(0);

/** A pad's sound started (`on`) or was stopped before its end. Phrases aren't included. */
export interface PadEvent {
  padId: string;
  source: string;
  on: boolean;
}
const padListeners = new Set<(e: PadEvent) => void>();
/** Listens for pads starting and stopping (the OBS link forwards them). Returns a function that stops listening. */
export function onPadEvent(fn: (e: PadEvent) => void): () => void {
  padListeners.add(fn);
  return () => padListeners.delete(fn);
}
const emitPad = (e: PadEvent) => {
  for (const fn of padListeners) fn(e);
};

let ctx: AudioContext | null = null;
let graph: Graph | null = null;
let bleepGate: GainNode | null = null;
const voices = new Set<Voice>();
const current = new Map<string, Voice>();
const held = new Set<string>();
const ready = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer>>();
let sinks = { headphones: '', call: '' };
let live = false;
const outputs: Record<Sum, boolean> = { headphones: true, call: true, recording: true };
let callEl: HTMLAudioElement | null = null;

/* ---------- Lifecycle ---------- */

/** Creates (or resumes) the context. Call from a user gesture. */
export function ensure(): { ctx: AudioContext; graph: Graph } {
  if (!ctx || !graph) {
    ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    graph = new Graph(ctx);
    graph.setLive(live);
    graph.setMicCut(micMuted || bleepOn, 0.001);
    for (const s of Object.keys(outputs) as Sum[]) graph.setOutput(s, outputs[s]);
    const tone = ctx.createOscillator();
    tone.frequency.value = 1000;
    bleepGate = ctx.createGain();
    bleepGate.gain.value = 0;
    tone.connect(bleepGate).connect(graph.buses.bleep);
    tone.start();
    void applyHeadphonesSink();
    void applyCallSink();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return { ctx, graph };
}

export const started = () => !!ctx;

/* ---------- Sounds ---------- */

function toMono(b: AudioBuffer): AudioBuffer {
  if (b.numberOfChannels === 1) return b;
  const out = new AudioBuffer({ length: b.length, sampleRate: b.sampleRate, numberOfChannels: 1 });
  const d = out.getChannelData(0);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const ch = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = d[i]! + ch[i]! / b.numberOfChannels;
  }
  return out;
}

/** Decodes a file at 48 kHz, mono. Throws if the browser can't read it. */
export async function decodeFile(data: ArrayBuffer): Promise<AudioBuffer> {
  const off = new OfflineAudioContext({ numberOfChannels: 1, length: 1, sampleRate: SR });
  return toMono(await off.decodeAudioData(data));
}

export function bufferFor(source: string): Promise<AudioBuffer> {
  const hit = ready.get(source);
  if (hit) return Promise.resolve(hit);
  let p = loading.get(source);
  if (!p) {
    const [kind, id = ''] = source.split(':');
    if (kind === 'factory' && isFactoryId(id)) p = factoryBuffer(id);
    else
      p = sounds.get(id).then(async (blob) => {
        if (!blob) throw new Error('missing sound');
        return decodeFile(await blob.arrayBuffer());
      });
    p.then(
      (b) => ready.set(source, b),
      () => loading.delete(source),
    );
    loading.set(source, p);
  }
  return p;
}

/** Forget a decoded user sound (after it is replaced or removed). */
export function forget(source: string) {
  ready.delete(source);
  loading.delete(source);
}

/* ---------- Pads ---------- */

function publish() {
  const next: Record<string, 'playing' | 'looping'> = {};
  for (const [id, v] of current) if (!v.stopping) next[id] = v.state;
  playing.value = next;
}

function fadeOut(v: Voice, fade: number) {
  if (!ctx || v.stopping) return;
  v.stopping = true;
  if (!v.phrase) emitPad({ padId: v.padId, source: v.source, on: false });
  const t = ctx.currentTime;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setValueAtTime(v.gain.gain.value, t);
  v.gain.gain.linearRampToValueAtTime(0, t + fade);
  try {
    v.src.stop(t + fade + 0.01);
  } catch {
    /* already stopped */
  }
  if (current.get(v.padId) === v) current.delete(v.padId);
}

function startVoice(pad: PadPlay, buffer: AudioBuffer, bus: EffectBus = padBus(pad.mode, pad.allowInCalls)) {
  const { ctx, graph } = ensure();
  // Polyphony: the oldest one-shot gives way first.
  const live = [...voices].filter((v) => !v.stopping);
  if (live.length >= MAX_VOICES) {
    const oldest = live.filter((v) => v.oneshot).sort((a, b) => a.start - b.start)[0] ?? live.sort((a, b) => a.start - b.start)[0];
    if (oldest) fadeOut(oldest, FADE.restart);
  }
  const loop = pad.mode === 'loop' || (pad.mode === 'hold' && pad.source.startsWith('factory:'));
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = loop;
  const gain = ctx.createGain();
  gain.gain.value = volumeGain(pad.volume);
  src.connect(gain).connect(graph.buses[bus]);
  const v: Voice = {
    padId: pad.id,
    source: pad.source,
    src,
    gain,
    start: ctx.currentTime,
    duration: buffer.duration,
    loop,
    oneshot: pad.mode === 'oneshot',
    phrase: bus === 'phrases',
    stopping: false,
    state: pad.mode === 'loop' ? 'looping' : 'playing',
  };
  src.onended = () => {
    voices.delete(v);
    if (current.get(v.padId) === v) current.delete(v.padId);
    publish();
  };
  src.start();
  voices.add(v);
  current.set(pad.id, v);
  publish();
  frames();
  if (!v.phrase) emitPad({ padId: pad.id, source: pad.source, on: true });
}

function isPlaying(id: string) {
  const v = current.get(id);
  return !!v && !v.stopping;
}

export async function padDown(pad: PadPlay) {
  ensure();
  held.add(pad.id);
  const action = padAction(pad.mode, isPlaying(pad.id), 'down');
  if (action.do === 'none') return;
  if (action.do === 'stop' || action.do === 'restart') {
    const v = current.get(pad.id);
    if (v) fadeOut(v, action.fade);
    publish();
    if (action.do === 'stop') return;
  }
  const buffer = ready.get(pad.source) ?? (await bufferFor(pad.source).catch(() => null));
  if (!buffer) return;
  // A hold pad released while its sound was still loading doesn't start.
  if (pad.mode === 'hold' && !held.has(pad.id)) return;
  startVoice(pad, buffer);
}

export function padUp(pad: PadPlay) {
  held.delete(pad.id);
  const action = padAction(pad.mode, isPlaying(pad.id), 'up');
  if (action.do === 'stop') {
    const v = current.get(pad.id);
    if (v) fadeOut(v, action.fade);
    publish();
  }
}

export function stopPad(id: string, fade: number = FADE.stopAll) {
  const v = current.get(id);
  if (v) fadeOut(v, fade);
  publish();
}

export function stopAll() {
  for (const v of voices) fadeOut(v, FADE.stopAll);
  held.clear();
  publish();
}

/* ---------- Phrases ---------- */

/** Plays a phrase clip on the phrases bus. One phrase at a time: a new one fades the last out over 20 ms. */
export function playPhrase(id: string, buffer: AudioBuffer) {
  ensure();
  for (const v of voices) if (v.phrase) fadeOut(v, FADE.phrase);
  startVoice({ id, source: `phrase:${id}`, mode: 'oneshot', volume: 100, allowInCalls: true }, buffer, 'phrases');
}

/* ---------- Bleep ---------- */

let micMuted = false;
let bleepOn = false;

/** Mute (M): the mic goes silent on every output, with a 10 ms ramp. */
export function setMuted(on: boolean) {
  micMuted = on;
  graph?.setMicCut(micMuted || bleepOn, 0.01);
}

/** The bleep tone, which also cuts the mic everywhere while held (5 ms ramps). */
export function bleep(on: boolean) {
  const { ctx, graph } = ensure();
  bleepOn = on;
  graph.setMicCut(micMuted || bleepOn, 0.005);
  if (!bleepGate) return;
  const t = ctx.currentTime;
  const g = bleepGate.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(on ? BLEEP_LEVEL : 0, t + 0.005);
}

/* ---------- Live switch and outputs ---------- */

export function setLive(on: boolean) {
  live = on;
  graph?.setLive(on);
}

export function setOutput(sum: Sum, on: boolean) {
  outputs[sum] = on;
  graph?.setOutput(sum, on);
}

export const canPickHeadphones = () => typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype;
export const canPickCall = () => typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

type SinkCapable = { setSinkId(id: string): Promise<void> };

async function applyHeadphonesSink(): Promise<boolean> {
  if (!ctx || !canPickHeadphones()) return false;
  try {
    await (ctx as unknown as SinkCapable).setSinkId(sinks.headphones);
    return true;
  } catch {
    return false;
  }
}

async function applyCallSink(): Promise<boolean> {
  if (!graph || !canPickCall()) return false;
  if (!sinks.call) {
    // No call device: nothing plays, so the call mix never doubles up in the headphones.
    if (callEl) {
      callEl.pause();
      callEl.srcObject = null;
    }
    return true;
  }
  if (!callEl) {
    callEl = new Audio();
    callEl.autoplay = true;
  }
  try {
    await (callEl as unknown as SinkCapable).setSinkId(sinks.call);
    callEl.srcObject = graph.callDest.stream;
    await callEl.play();
    return true;
  } catch {
    callEl.pause();
    callEl.srcObject = null;
    return false;
  }
}

/** Sets the output devices. Resolves false if a device couldn't be used. */
export async function setSinks(next: { headphones?: string; call?: string }): Promise<{ headphones: boolean; call: boolean }> {
  sinks = { ...sinks, ...next };
  const [headphones, call] = await Promise.all([ctx ? applyHeadphonesSink() : true, graph ? applyCallSink() : true]);
  return { headphones, call };
}

/* ---------- Progress and level: one animation-frame loop ---------- */

let frameWin: Window = window;
const docs = new Set<Document>([document]);
let frameId = 0;
let lastFrame = 0;
const scratch = new Float32Array(1024);

/** Pads in these documents get `--remaining`. The floating window registers its document. */
export function registerDocument(doc: Document) {
  docs.add(doc);
}
export function unregisterDocument(doc: Document) {
  docs.delete(doc);
}
/** The window whose animation frames drive the loop (the floating window keeps running when the tab is hidden). */
export function setFrameWindow(w: Window) {
  if (frameId) frameWin.cancelAnimationFrame(frameId);
  frameId = 0;
  frameWin = w;
  frames();
}

function meterStep(analyser: AnalyserNode, meter: typeof level, dt: number) {
  analyser.getFloatTimeDomainData(scratch);
  let sum = 0;
  for (let i = 0; i < scratch.length; i++) sum += scratch[i]! * scratch[i]!;
  const rms = Math.sqrt(sum / scratch.length);
  const db = rms > 0 ? 20 * Math.log10(rms) : -100;
  const target = Math.max(0, Math.min(1, (db + 60) / 60));
  const next = Math.max(target, meter.value - dt / 0.3);
  if (Math.abs(next - meter.value) > 0.002) meter.value = next;
}

function measure(dt: number) {
  if (!graph) return;
  meterStep(graph.analyser, level, dt);
  meterStep(graph.musicAnalyser, musicLevel, dt);
}

function tick(now: number) {
  frameId = 0;
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;
  if (ctx) {
    for (const v of current.values()) {
      if (v.stopping) continue;
      const remaining = v.loop ? 1 : Math.max(0, 1 - (ctx.currentTime - v.start) / v.duration);
      for (const d of docs) for (const el of d.querySelectorAll<HTMLElement>(`[data-pad="${v.padId}"]`)) el.style.setProperty('--remaining', remaining.toFixed(4));
    }
    measure(dt);
  }
  if (current.size > 0 || level.value > 0 || musicLevel.value > 0) frames();
  else lastFrame = 0;
}

function frames() {
  if (!frameId) frameId = frameWin.requestAnimationFrame(tick);
}
