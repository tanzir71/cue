// The OBS overlay (/app/obs/, camera-and-obs.md): a 1920 × 1080 browser source with a transparent
// background. It reads its connection from the URL hash (OBS's browser has its own profile, so never
// from storage), listens for the console's triggers, plays factory pads and phrases itself so the
// audio lands in OBS's mix, and draws the moments with the camera compositor's renderers.
import OBSWebSocket, { EventSubscription } from 'obs-websocket-js';
import '../styles/obs.css';
import { brand } from '../brand';
import { FACTORY_PADS } from '../content/factory';
import { factoryBuffer, isFactoryId } from '../engine/audio/factory';
import { SR } from '../engine/audio/factory/tools';
import { FADE, volumeGain } from '../engine/audio/padModes';
import { cleanClip } from '../engine/audio/phraseDsp';
import { backoffMs, readTrigger, type Trigger } from '../engine/obs/obs';
import { drawMoments, fireConfetti, frameAt, hasMoments, loadMomentFonts, momentsOff, readColors, settle, type MomentColors } from '../engine/video/moments';
import { FACTORY_VOLUME, OBS_ADDRESS } from '../state/persist';

const BASE = import.meta.env.BASE_URL;
const W = 1920;
const H = 1080;

/* ---------- Audio ---------- */

let ctx: AudioContext | null = null;
function audio(): AudioContext {
  ctx ??= new AudioContext({ sampleRate: SR });
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}
const pads = new Map<string, Voice>();
/** Bumped on every trigger for a pad, so a late-loading sound doesn't start after its stop. */
const padTurn = new Map<string, number>();
let phrase: Voice | null = null;
let phraseTurn = 0;
let clipVersions: Promise<Record<string, string>> | null = null;

/** Per clip, a short hash of its file, from the phrase index (as the console uses), so a changed clip isn't served from a cache. */
function versions(): Promise<Record<string, string>> {
  clipVersions ??= fetch(`${BASE}phrases/index.json`)
    .then((r) => (r.ok ? r.json() : {}) as Promise<{ versions?: Record<string, string> }>)
    .then((j) => j.versions ?? {})
    .catch(() => {
      clipVersions = null;
      return {};
    });
  return clipVersions;
}

function play(buffer: AudioBuffer, loop: boolean, gain: number): Voice {
  const c = audio();
  const src = c.createBufferSource();
  src.buffer = buffer;
  src.loop = loop;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(c.destination);
  src.start();
  return { src, gain: g };
}

function fade(v: Voice, seconds: number) {
  const c = audio();
  const t = c.currentTime;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setValueAtTime(v.gain.gain.value, t);
  v.gain.gain.linearRampToValueAtTime(0, t + seconds);
  try {
    v.src.stop(t + seconds + 0.01);
  } catch {
    /* already stopped */
  }
}

async function pad(id: string, on: boolean) {
  if (!isFactoryId(id)) return;
  const turn = (padTurn.get(id) ?? 0) + 1;
  padTurn.set(id, turn);
  const old = pads.get(id);
  if (old) {
    fade(old, on ? FADE.restart : FADE.stopAll);
    pads.delete(id);
  }
  if (!on) return;
  const buffer = await factoryBuffer(id);
  if (padTurn.get(id) !== turn) return;
  // Factory loops, and hold pads while held, repeat until the console says stop.
  const mode = FACTORY_PADS.find((p) => p.sound === id)?.mode ?? 'oneshot';
  const v = play(buffer, mode === 'loop' || mode === 'hold', volumeGain(FACTORY_VOLUME));
  pads.set(id, v);
  v.src.onended = () => {
    if (pads.get(id) === v) pads.delete(id);
  };
}

async function decode(data: ArrayBuffer): Promise<AudioBuffer> {
  const off = new OfflineAudioContext({ numberOfChannels: 1, length: 1, sampleRate: SR });
  const b = await off.decodeAudioData(data);
  const mono = new Float32Array(b.length);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const ch = b.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] = mono[i]! + ch[i]! / b.numberOfChannels;
  }
  const clean = cleanClip(mono, b.sampleRate);
  const out = new AudioBuffer({ length: Math.max(1, clean.length), sampleRate: SR, numberOfChannels: 1 });
  out.copyToChannel(clean, 0);
  return out;
}

/** One phrase at a time, cleaned up like the console's. */
async function sayPhrase(id: string, lang: string) {
  if (!/^[a-z0-9-]+$/.test(id) || !/^[a-z]{2}$/.test(lang)) return;
  const turn = ++phraseTurn;
  try {
    const v = (await versions())[id];
    const r = await fetch(`${BASE}phrases/${lang}/${id}.mp3${v ? `?v=${encodeURIComponent(v)}` : ''}`);
    if (!r.ok) return;
    const buffer = await decode(await r.arrayBuffer());
    if (turn !== phraseTurn) return;
    if (phrase) fade(phrase, FADE.phrase);
    phrase = play(buffer, false, 1);
  } catch {
    /* a clip that doesn't load is skipped */
  }
}

function stopAll() {
  for (const [id, v] of pads) {
    fade(v, FADE.stopAll);
    padTurn.set(id, (padTurn.get(id) ?? 0) + 1);
  }
  pads.clear();
  phraseTurn++;
  if (phrase) fade(phrase, FADE.stopAll);
  phrase = null;
}

/* ---------- Moments ---------- */

const canvas = document.getElementById('overlay') as HTMLCanvasElement;
const g = canvas.getContext('2d')!;
let state = momentsOff();
let tag = { name: '', role: '' };
let finish = 'cobalt';
let colors: MomentColors = readColors(document, finish);
let raf = 0;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw() {
  raf = 0;
  const now = performance.now();
  state = settle(state, now);
  g.clearRect(0, 0, W, H);
  const f = frameAt(state, now, tag, brand.name);
  if (hasMoments(f)) drawMoments(g, W, H, f, colors);
  // Keep drawing while something moves (the timer, confetti, a name tag flash).
  if (state.timerAt !== null || state.confettiAt !== null || now < state.flashUntil) redraw();
}

function redraw() {
  if (!raf) raf = requestAnimationFrame(draw);
}

function moment(t: Extract<Trigger, { type: 'moment' }>) {
  if (t.name !== undefined) tag = { name: t.name, role: t.role ?? '' };
  if (t.finish && t.finish !== finish) {
    finish = t.finish;
    colors = readColors(document, finish);
  }
  const now = performance.now();
  if (t.id === 'nametag') state = { ...state, nametag: t.on };
  else if (t.id === 'brb') state = { ...state, brb: t.on };
  else if (t.id === 'timer') state = { ...state, timerAt: t.on ? now : null };
  else state = fireConfetti(state, now, reducedMotion());
  redraw();
}

function handle(t: Trigger) {
  if (t.type === 'pad') void pad(t.id, t.on);
  else if (t.type === 'phrase') void sayPhrase(t.id, t.lang);
  else if (t.type === 'moment') moment(t);
  else stopAll();
}

/* ---------- Connection ---------- */

const hash = new URLSearchParams(location.hash.slice(1));
const address = hash.get('ws') || OBS_ADDRESS;
const password = hash.get('pw') ?? '';
let attempt = 0;

async function connect() {
  const obs = new OBSWebSocket();
  let opened = false;
  obs.on('CustomEvent', (e) => {
    const t = readTrigger(e);
    if (t) handle(t);
  });
  obs.on('ConnectionClosed', () => {
    if (!opened) return;
    opened = false;
    attempt = 0;
    setTimeout(() => void connect(), backoffMs(attempt++));
  });
  try {
    await obs.connect(address, password || undefined, { eventSubscriptions: EventSubscription.General });
    opened = true;
    attempt = 0;
  } catch (e) {
    // A wrong password won't get better by trying again.
    if ((e as { code?: number }).code === 4009) return;
    setTimeout(() => void connect(), backoffMs(attempt++));
  }
}

void loadMomentFonts().then(redraw);
void connect();
