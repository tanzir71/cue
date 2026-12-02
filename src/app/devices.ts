// Device lists for Settings (mics and outputs). Permission is asked only when a picker is opened.
import { signal } from '@preact/signals';
import type { DeviceOption } from '../views/Settings';

export const outputDevices = signal<DeviceOption[]>([]);
export const inputDevices = signal<DeviceOption[]>([]);

const usable = (d: MediaDeviceInfo) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications';

let asked = false;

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
}

export function watchDevices() {
  navigator.mediaDevices?.addEventListener?.('devicechange', () => void refreshOutputs());
  void refreshOutputs();
}
