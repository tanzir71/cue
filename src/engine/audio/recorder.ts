// Recorder (audio-engine.md, section 12): the recording mix as WebM/Opus, saved on this computer.
import { signal } from '@preact/signals';
import { brand } from '../../brand';
import { ensure } from './engine';
import { formatDuration, recordingName } from './micMath';
import { withDuration } from './webm';

export const recording = signal(false);
/** `HH:MM:SS`, updated every second while recording. */
export const recordTime = signal('00:00:00');
/** Set once a recording has been saved this session ("Saved on this computer"). */
export const recordSaved = signal(false);

let recorder: MediaRecorder | null = null;
let chunks: Blob[] = [];
let startedAt = 0;
let clock: ReturnType<typeof setInterval> | undefined;
let name = '';

function warnOnClose(e: BeforeUnloadEvent) {
  e.preventDefault();
}

function mimeType(): string {
  const want = 'audio/webm;codecs=opus';
  return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(want) ? want : 'audio/webm';
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined';
}

/** Starts recording everything that goes to the recording mix. Call from a press. */
export function startRecording() {
  if (recorder || !canRecord()) return;
  const { graph } = ensure();
  chunks = [];
  recorder = new MediaRecorder(graph.recDest.stream, { mimeType: mimeType(), audioBitsPerSecond: 128000 });
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.start(1000);
  startedAt = performance.now();
  name = recordingName(brand.name, new Date());
  recordTime.value = '00:00:00';
  recordSaved.value = false;
  clock = setInterval(() => (recordTime.value = formatDuration(performance.now() - startedAt)), 250);
  addEventListener('beforeunload', warnOnClose);
  recording.value = true;
}

interface SaveWindow {
  showSaveFilePicker?: (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;
}

/**
 * Stops and saves. Asks where to save first, while the press still counts as a user gesture;
 * if the browser has no save picker (or it's cancelled), the file downloads instead, so nothing is lost.
 */
export async function stopRecording(from: Window = window) {
  const rec = recorder;
  if (!rec) return;
  const picker = (from as unknown as SaveWindow).showSaveFilePicker ?? (window as unknown as SaveWindow).showSaveFilePicker;
  const handle = picker ? picker({ suggestedName: name, types: [{ description: 'WebM audio', accept: { 'audio/webm': ['.webm'] } }] }).catch(() => null) : Promise.resolve(null);
  const stopped = new Promise<void>((resolve) => (rec.onstop = () => resolve()));
  const lengthMs = performance.now() - startedAt;
  rec.stop();
  recorder = null;
  clearInterval(clock);
  removeEventListener('beforeunload', warnOnClose);
  recording.value = false;
  await stopped;
  // Give the file its length, so players can show it and seek.
  const raw = new Uint8Array(await new Blob(chunks).arrayBuffer());
  const blob = new Blob([withDuration(raw, lengthMs)], { type: 'audio/webm' });
  chunks = [];
  const file = await handle;
  try {
    if (file) {
      const w = await file.createWritable();
      await w.write(blob);
      await w.close();
    } else download(blob, from.document);
    recordSaved.value = true;
  } catch {
    download(blob, from.document);
    recordSaved.value = true;
  }
}

function download(blob: Blob, doc: Document) {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = name;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
