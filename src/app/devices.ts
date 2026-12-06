// Device lists for Settings (mics, cameras and outputs). Permission is asked only when a picker is opened.
import { signal } from '@preact/signals';
import type { DeviceOption } from '../views/Settings';
import { micFor } from './cable';

export const outputDevices = signal<DeviceOption[]>([]);
export const inputDevices = signal<DeviceOption[]>([]);
export const cameraDevices = signal<DeviceOption[]>([]);

const usable = (d: MediaDeviceInfo) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications';

let asked = false;
let askedCamera = false;

async function list(): Promise<MediaDeviceInfo[]> {
  try {
    return await navigator.mediaDevices.enumerateDevices();
  } catch {
    return [];
  }
}

export async function refreshOutputs(ask = false) {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  let all = await list();
  const outs = () => all.filter((d) => d.kind === 'audiooutput');
  // Chrome hides device names until a page may use the mic; ask once, then let go of it at once.
  if (ask && !asked && outs().every((d) => !d.label)) {
    asked = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const t of s.getTracks()) t.stop();
      all = await list();
    } catch {
      /* names stay hidden; the pickers still work by number */
    }
  }
  outputDevices.value = outs()
    .filter(usable)
    .map((d) => ({ id: d.deviceId, label: d.label }));
  inputDevices.value = all
    .filter((d) => d.kind === 'audioinput' && usable(d))
    .map((d) => ({ id: d.deviceId, label: d.label }));
  cameraDevices.value = all.filter((d) => d.kind === 'videoinput' && d.deviceId).map((d) => ({ id: d.deviceId, label: d.label }));
}

/** The camera picker: camera names stay hidden until the page may use a camera, so ask once, then let go. */
export async function refreshCameras() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  const cams = (await list()).filter((d) => d.kind === 'videoinput');
  if (!askedCamera && cams.length && cams.every((d) => !d.label)) {
    askedCamera = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      for (const t of s.getTracks()) t.stop();
    } catch {
      /* names stay hidden */
    }
  }
  await refreshOutputs();
}

/** The mic to open for a saved choice: "System default" never means VB-CABLE's output (cable.ts). */
export async function safeMic(saved: string): Promise<string> {
  if (saved || !navigator.mediaDevices?.enumerateDevices) return saved;
  const inputs = async () => (await list()).filter((d) => d.kind === 'audioinput');
  let all = await inputs();
  if (all.length && all.every((d) => !d.label)) {
    // Names are hidden until the page may use the mic: ask once, let go at once, then look again.
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const t of s.getTracks()) t.stop();
      all = await inputs();
    } catch {
      return saved;
    }
  }
  return micFor(saved, all);
}

export function watchDevices() {
  navigator.mediaDevices?.addEventListener?.('devicechange', () => void refreshOutputs());
  void refreshOutputs();
}
