// The console's side of the call extension (docs/build/extension.md, bridge A). When a meeting page
// picks Cue Mic or Cue Camera, the extension asks this tab for a link: an RTCPeerConnection that
// carries the call mix and the camera output to that page. No ICE servers, so only host candidates:
// the media stays on this computer. The extension's content script talks to this page through
// window messages tagged CONSOLE_TAG; anything malformed is ignored.
import { effect, signal } from '@preact/signals';
import * as engine from '../engine/audio/engine';
import { micState } from '../engine/audio/mic';
import { cameraStream, paintIdle } from '../engine/video/camera';
import { BRIDGE_V, CONSOLE_TAG, readToConsole, tuneSdp, type Command, type FromConsole, type PillState, type ToConsole } from '../bridge/protocol';
import { live, saved } from '../state/store';
import { bleepDown, bleepUp, micOn, padDown, padUp, phraseAt, setLive, setSize, stepCategory, stopAll, toggleMute } from './actions';
import { board, consoleData } from './data';

/** How many meeting links want the camera. The camera runs while this is above 0 (main.tsx). */
export const bridgeVideo = signal(0);
/** True once the extension has said hello: the console then shows nothing new, it just answers. */
export const extensionHere = signal(false);

interface Link {
  pc: RTCPeerConnection;
  video: boolean;
}
const links = new Map<string, Link>();
const GATHER_MS = 2000;
const STATE_MS = 100;
/** Global shortcuts have no key-up, so a pad gets a short press. */
const TAP_MS = 120;
const BLEEP_MS = 1000;

function post(msg: FromConsole) {
  window.postMessage({ [CONSOLE_TAG]: 'page', v: BRIDGE_V, msg }, location.origin);
}

function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      pc.removeEventListener('icegatheringstatechange', check);
      clearTimeout(timer);
      resolve();
    };
    const check = () => pc.iceGatheringState === 'complete' && done();
    const timer = setTimeout(done, GATHER_MS);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

async function micAllowed(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted';
  } catch {
    return false;
  }
}

async function open(id: string, audio: boolean, video: boolean) {
  close(id);
  const pc = new RTCPeerConnection({ iceServers: [] });
  const link: Link = { pc, video };
  links.set(id, link);
  try {
    if (audio) {
      const { ctx, graph } = engine.ensure();
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      // The voice only reaches the call mix with the mic on. If it was allowed before, turn it on.
      if (micState.peek() === 'off' && saved.peek().micOn && (await micAllowed())) void micOn();
      const track = graph.callDest.stream.getAudioTracks()[0];
      if (track) pc.addTrack(track, graph.callDest.stream);
    }
    if (video) {
      bridgeVideo.value++;
      const s = cameraStream();
      paintIdle();
      const track = s.getVideoTracks()[0];
      if (track) {
        const sender = pc.addTrack(track, s);
        const p = sender.getParameters();
        p.degradationPreference = 'maintain-resolution';
        for (const e of p.encodings ?? []) {
          e.maxBitrate = 8_000_000;
          e.maxFramerate = 30;
        }
        await sender.setParameters(p).catch(() => undefined);
      }
    }
    pc.addEventListener('connectionstatechange', () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') close(id);
    });
    const offer = await pc.createOffer();
    await pc.setLocalDescription({ type: 'offer', sdp: tuneSdp(offer.sdp ?? '') });
    await gathered(pc);
    if (links.get(id) !== link) return;
    post({ type: 'offer', id, sdp: pc.localDescription?.sdp ?? '' });
  } catch (e) {
    close(id);
    post({ type: 'fail', id, reason: (e as Error).name || 'Error' });
  }
}

function close(id: string) {
  const link = links.get(id);
  if (!link) return;
  links.delete(id);
  if (link.video) bridgeVideo.value = Math.max(0, bridgeVideo.value - 1);
  link.pc.close();
}

function command(name: Command) {
  const pad = /^pad-([1-4])$/.exec(name);
  if (pad) {
    const i = Number(pad[1]) - 1;
    if (board.peek() === 'phrases') return phraseAt(i);
    padDown(i);
    setTimeout(() => padUp(i), TAP_MS);
    return;
  }
  if (name === 'bleep') {
    bleepDown();
    setTimeout(bleepUp, BLEEP_MS);
  } else if (name === 'stop') stopAll();
  else if (name === 'mute') toggleMute();
  else if (name === 'category') stepCategory(1);
  else if (name === 'live') setLive(!live.peek());
}

/** The popup's Pill. */
function action(m: Extract<ToConsole, { type: 'action' }>) {
  const i = typeof m.arg === 'number' && m.arg >= 0 && m.arg < 4 ? Math.floor(m.arg) : -1;
  switch (m.name) {
    case 'pillPadDown':
      return i >= 0 && padDown(i);
    case 'pillPadUp':
      return i >= 0 && padUp(i);
    case 'bleepDown':
      return bleepDown();
    case 'bleepUp':
      return bleepUp();
    case 'toggleMute':
      return toggleMute();
    case 'setLive':
      return setLive(m.arg === true);
    case 'openDeck':
      return setSize('deck');
  }
}

export function pillState(): PillState {
  const d = consoleData.peek();
  return {
    live: d.live,
    muted: d.muted,
    bleeping: d.bleeping,
    level: d.level,
    mic: d.mic,
    wordmarkLive: d.wordmarkLive,
    finish: saved.peek().finish,
    pillPads: d.pillPads.map((p) => ({ label: p.label, shortcut: p.shortcut, mode: p.mode, state: p.state, slot: p.slot })),
  };
}

type Send = (msg: FromConsole) => void;
/** One state watch per remote (the extension's popup, or the desktop shell and its Pill window). */
const watches = new Map<Send, () => void>();
function watch(on: boolean, send: Send) {
  watches.get(send)?.();
  watches.delete(send);
  if (!on) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const dispose = effect(() => {
    void consoleData.value;
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      send({ type: 'state', state: pillState() });
    }, STATE_MS);
  });
  watches.set(send, () => {
    dispose();
    clearTimeout(timer);
  });
}

/** What a remote may ask of the console: shortcuts, the Pill's keys, and a state watch. */
export function remote(m: ToConsole, send: Send) {
  switch (m.type) {
    case 'command':
      return command(m.name);
    case 'action':
      return action(m);
    case 'watch':
      return watch(m.on, send);
  }
}

function receive(m: ToConsole) {
  switch (m.type) {
    case 'hello':
      extensionHere.value = true;
      return post({ type: 'ready' });
    case 'open':
      return void open(m.id, m.audio, m.video);
    case 'answer': {
      const link = links.get(m.id);
      if (link) void link.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }).catch(() => close(m.id));
      return;
    }
    case 'close':
      return close(m.id);
    default:
      return remote(m, post);
  }
}

/** Starts listening for the extension. Safe without it: nothing is sent unless it says hello. */
export function startBridge() {
  addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data as Record<string, unknown> | null;
    if (!d || d[CONSOLE_TAG] !== 'ext' || d.v !== BRIDGE_V) return;
    const m = readToConsole(d.msg);
    if (m) receive(m);
  });
  // The content script may have loaded first.
  post({ type: 'ready' });
  // While a meeting uses Cue Camera with the real camera off, keep frames coming.
  let idle: ReturnType<typeof setInterval> | undefined;
  effect(() => {
    const want = bridgeVideo.value > 0;
    if (want && !idle) idle = setInterval(paintIdle, 250);
    else if (!want && idle) {
      clearInterval(idle);
      idle = undefined;
    }
  });
  addEventListener('pagehide', () => {
    for (const id of [...links.keys()]) close(id);
  });
}

/** For checks only; never shown. What each link is sending right now. */
export async function bridgeStats() {
  const out: { id: string; video?: { w?: number; h?: number; fps?: number; limit?: string }; audio?: { packets?: number } }[] = [];
  for (const [id, l] of links) {
    const row: (typeof out)[number] = { id };
    (await l.pc.getStats()).forEach((s) => {
      if (s.type !== 'outbound-rtp') return;
      if (s.kind === 'video') row.video = { w: s.frameWidth, h: s.frameHeight, fps: s.framesPerSecond, limit: s.qualityLimitationReason };
      else row.audio = { packets: s.packetsSent };
    });
    out.push(row);
  }
  return out;
}
