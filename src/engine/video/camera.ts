// The camera (camera-and-obs.md): capture, segmentation for Blur and Backdrop, the compositor,
// then moments on top. Frames are processed on this computer only. No UI imports.
import { signal } from '@preact/signals';
import type { LookId } from '../../views/types';
import { Compositor, OUT_H, OUT_W, coverCrop, needsMask } from './compositor';
import { drawMoments, hasMoments, type MomentColors, type MomentsFrame } from './moments';
import { MASK_H, MASK_W } from './models';
import type { SegIn, SegOut } from './segmenter.worker';

export type CameraState = 'off' | 'starting' | 'on' | 'denied' | 'none';
export const cameraState = signal<CameraState>('off');
/** The device name, exactly as the browser gives it. */
export const cameraLabel = signal('');

/** For checks only; never shown. */
export const cameraStats = { fps: 0, frameMs: 0, segMs: 0, segEvery: 1, delegate: '', masks: 0 };

/** Frames slower than this for 2 s halve the segmentation rate. */
const SLOW_MS = 40;
const SLOW_FOR_MS = 2000;

export interface CameraInputs {
  /** The moments to draw on this frame. */
  moments(): MomentsFrame;
  colors(): MomentColors;
  /** Backdrop colour (the finish's chassis), 0..1 RGB. */
  backdrop(): [number, number, number];
}

let inputs: CameraInputs | null = null;
export function configureCamera(i: CameraInputs) {
  inputs = i;
}

let stream: MediaStream | null = null;
let stopFrames: (() => void) | null = null;
let comp: Compositor | null = null;
let look: LookId = 'natural';
const previews = new Set<HTMLCanvasElement>();
let out: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; stream: MediaStream } | null = null;

let worker: Worker | null = null;
let segReady = false;
let segBusy = false;
let segSentAt = 0;
let frameNo = 0;
let slowSince = 0;
let fpsCount = 0;
let fpsAt = 0;

/* ---------- Segmentation ---------- */

function modelsBase() {
  return new URL(`${import.meta.env.BASE_URL}models/`, location.href).href;
}

function ensureSegmenter() {
  if (worker) return;
  worker = new Worker(new URL('./segmenter.worker.ts', import.meta.url), { type: 'module', name: 'segmenter' });
  worker.onmessage = (e: MessageEvent<SegOut>) => {
    const m = e.data;
    if (m.type === 'ready') {
      segReady = true;
      cameraStats.delegate = m.delegate;
    } else if (m.type === 'mask') {
      segBusy = false;
      cameraStats.segMs = performance.now() - segSentAt;
      cameraStats.masks++;
      if (needsMask(look)) comp?.setMask(m.data, m.w, m.h);
    } else if (m.type === 'skip') {
      segBusy = false;
    } else if (m.type === 'error') {
      // The look falls back to the plain picture; nothing is announced.
      stopSegmenter();
    }
  };
  worker.onerror = () => stopSegmenter();
  worker.postMessage({ type: 'init', base: modelsBase() } satisfies SegIn);
}

function stopSegmenter() {
  worker?.terminate();
  worker = null;
  segReady = false;
  segBusy = false;
  comp?.clearMask();
}

function sendFrame(source: VideoFrame | HTMLVideoElement, sw: number, sh: number, crop: [number, number, number, number], ts: number) {
  if (!worker) return;
  segBusy = true;
  segSentAt = performance.now();
  const [x, y, w, h] = crop;
  const frame = typeof VideoFrame !== 'undefined' && source instanceof VideoFrame ? source.clone() : source;
  createImageBitmap(frame, Math.round(x * sw), Math.round(y * sh), Math.round(w * sw), Math.round(h * sh), { resizeWidth: MASK_W, resizeHeight: MASK_H, resizeQuality: 'low' })
    .then((bitmap) => {
      if (worker) worker.postMessage({ type: 'frame', bitmap, ts } satisfies SegIn, [bitmap]);
      else {
        bitmap.close();
        segBusy = false;
      }
    })
    .catch(() => (segBusy = false))
    .finally(() => {
      if (frame !== source) (frame as VideoFrame).close();
    });
}

/* ---------- Frames ---------- */

function drawPreview(c: HTMLCanvasElement, m: MomentsFrame, colors: MomentColors) {
  if (!comp) return;
  const g = c.getContext('2d', { alpha: false });
  if (!g) return;
  g.drawImage(comp.canvas, 0, 0, c.width, c.height);
  if (hasMoments(m)) drawMoments(g, c.width, c.height, m, colors, { nametag: false });
}

function process(source: VideoFrame | HTMLVideoElement, sw: number, sh: number, ts: number) {
  if (!comp || !inputs || !sw || !sh) return;
  const t0 = performance.now();
  const crop = coverCrop(sw, sh);
  if (needsMask(look) && segReady && !segBusy && frameNo % cameraStats.segEvery === 0) sendFrame(source, sw, sh, crop, ts);
  frameNo++;
  const m = inputs.moments();
  const colors = inputs.colors();
  // Be right back replaces the picture, so the look can rest.
  if (!m.brb) comp.render(source, crop, look, inputs.backdrop());
  for (const c of previews) {
    if (c.isConnected) drawPreview(c, m, colors);
    else previews.delete(c);
  }
  if (out) {
    out.g.drawImage(comp.canvas, 0, 0);
    if (hasMoments(m)) drawMoments(out.g, OUT_W, OUT_H, m, colors);
  }
  measure(t0);
}

function measure(t0: number) {
  const now = performance.now();
  cameraStats.frameMs = now - t0;
  const slow = Math.max(cameraStats.frameMs, needsMask(look) ? cameraStats.segMs : 0) > SLOW_MS;
  if (!slow) slowSince = 0;
  else if (!slowSince) slowSince = now;
  else if (now - slowSince > SLOW_FOR_MS) cameraStats.segEvery = 2;
  fpsCount++;
  if (!fpsAt) fpsAt = now;
  if (now - fpsAt >= 1000) {
    cameraStats.fps = Math.round((fpsCount * 1000) / (now - fpsAt));
    fpsCount = 0;
    fpsAt = now;
  }
}

interface TrackProcessor {
  readable: ReadableStream<VideoFrame>;
}
type TrackProcessorCtor = new (o: { track: MediaStreamTrack; maxBufferSize?: number }) => TrackProcessor;

/** Feeds `process` with every frame: MediaStreamTrackProcessor where there is one, else a video element. */
function readFrames(track: MediaStreamTrack): () => void {
  const Processor = (globalThis as unknown as { MediaStreamTrackProcessor?: TrackProcessorCtor }).MediaStreamTrackProcessor;
  if (Processor) {
    const reader = new Processor({ track, maxBufferSize: 2 }).readable.getReader();
    let alive = true;
    void (async () => {
      while (alive) {
        let r: ReadableStreamReadResult<VideoFrame>;
        try {
          r = await reader.read();
        } catch {
          break;
        }
        if (r.done) break;
        const f = r.value;
        try {
          if (alive) process(f, f.displayWidth, f.displayHeight, f.timestamp / 1000);
        } finally {
          f.close();
        }
      }
    })();
    return () => {
      alive = false;
      reader.cancel().catch(() => undefined);
    };
  }
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.srcObject = new MediaStream([track]);
  void v.play().catch(() => undefined);
  let id = 0;
  const step = (_now: number, meta: VideoFrameCallbackMetadata) => {
    process(v, v.videoWidth, v.videoHeight, meta.mediaTime * 1000);
    id = v.requestVideoFrameCallback(step);
  };
  id = v.requestVideoFrameCallback(step);
  return () => {
    v.cancelVideoFrameCallback(id);
    v.pause();
    v.srcObject = null;
  };
}

/* ---------- Public ---------- */

async function open(deviceId: string): Promise<MediaStream> {
  const video: MediaTrackConstraints = { width: 1280, height: 720, frameRate: 30 };
  if (!deviceId) return navigator.mediaDevices.getUserMedia({ video, audio: false });
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { ...video, deviceId: { exact: deviceId } }, audio: false });
  } catch (e) {
    // The saved camera is gone: use the default one.
    if ((e as DOMException).name === 'OverconstrainedError' || (e as DOMException).name === 'NotFoundError') return navigator.mediaDevices.getUserMedia({ video, audio: false });
    throw e;
  }
}

/** Turns the camera on. Resolves with the new state. */
export async function startCamera(deviceId = ''): Promise<CameraState> {
  if (cameraState.value === 'starting') return 'starting';
  stopCamera();
  cameraState.value = 'starting';
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
    stream = await open(deviceId);
  } catch (e) {
    const name = (e as DOMException).name;
    cameraState.value = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'none';
    return cameraState.value;
  }
  const track = stream.getVideoTracks()[0];
  if (!track) {
    stopCamera();
    cameraState.value = 'none';
    return 'none';
  }
  try {
    comp ??= new Compositor();
  } catch {
    stopCamera();
    cameraState.value = 'none';
    return 'none';
  }
  cameraLabel.value = track.label;
  track.addEventListener('ended', () => {
    if (stream?.getVideoTracks()[0] !== track) return;
    stopCamera();
    cameraState.value = 'none';
  });
  slowSince = 0;
  cameraStats.segEvery = 1;
  stopFrames = readFrames(track);
  cameraState.value = 'on';
  if (needsMask(look)) ensureSegmenter();
  return 'on';
}

export function stopCamera() {
  stopFrames?.();
  stopFrames = null;
  for (const t of stream?.getTracks() ?? []) t.stop();
  stream = null;
  stopSegmenter();
  cameraLabel.value = '';
  cameraState.value = 'off';
}

export function setLook(l: LookId) {
  look = l;
  if (!needsMask(l)) {
    comp?.clearMask();
    stopSegmenter();
  } else if (stream) ensureSegmenter();
}

/** The Desk preview draws into this canvas (and stops when it leaves the page). */
export function attachPreview(c: HTMLCanvasElement | null) {
  if (c) previews.add(c);
}

/** The camera output with the look and every moment, 1280 × 720 at 30 fps (the extension's Cue Camera in M6). */
export function cameraStream(): MediaStream {
  if (!out) {
    const canvas = document.createElement('canvas');
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const g = canvas.getContext('2d', { alpha: false })!;
    out = { canvas, g, stream: canvas.captureStream(30) };
  }
  return out.stream;
}

/** While the camera is off, the output still carries frames for the call (Cue Camera): the finish's
 * colour and the moments. The bridge calls this a few times a second while a meeting uses it. */
export function paintIdle() {
  if (!out || !inputs || cameraState.value === 'on') return;
  const m = inputs.moments();
  const colors = inputs.colors();
  out.g.fillStyle = colors.chassisBase;
  out.g.fillRect(0, 0, OUT_W, OUT_H);
  if (hasMoments(m)) drawMoments(out.g, OUT_W, OUT_H, m, colors);
}
