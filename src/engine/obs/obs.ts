// The OBS link (camera-and-obs.md, "OBS"): obs-websocket v5 to the user's own OBS, on this computer.
// The connection state shows only in Settings; nothing here ever interrupts.
import { signal } from '@preact/signals';
import OBSWebSocket, { EventSubscription } from 'obs-websocket-js';

export type ObsState = 'off' | 'connecting' | 'connected' | 'retrying' | 'failed';
export const obsState = signal<ObsState>('off');
/** Scene names, top of OBS's list first, up to 14 (the OBS bank's pads). */
export const obsScenes = signal<string[]>([]);
export const obsProgram = signal('');
export const obsRecording = signal(false);
/** The replay buffer is running, so Save replay can work. */
export const obsReplay = signal(false);
/** Why the last attempt failed: a wrong password isn't retried. */
export const obsError = signal<'' | 'auth' | 'unreachable'>('');

export const MAX_SCENES = 14;
/** Reconnect delays in seconds; the last one repeats. */
export const BACKOFF_S = [2, 5, 10, 30] as const;
export const backoffMs = (attempt: number) => BACKOFF_S[Math.min(attempt, BACKOFF_S.length - 1)]! * 1000;

/** What the console sends to the overlay with BroadcastCustomEvent. */
export type Trigger =
  | { app: 'cue'; v: 1; type: 'pad'; id: string; on: boolean }
  | { app: 'cue'; v: 1; type: 'phrase'; id: string; lang: string }
  | { app: 'cue'; v: 1; type: 'moment'; id: 'nametag' | 'brb' | 'timer' | 'confetti'; on: boolean; name?: string; role?: string; finish?: string }
  | { app: 'cue'; v: 1; type: 'stop' };

/** OBS lists scenes bottom-up; the console shows them as OBS's list reads, top first. */
export function sceneNames(scenes: { sceneName?: unknown; sceneIndex?: unknown }[]): string[] {
  return [...scenes]
    .sort((a, b) => Number(b.sceneIndex ?? 0) - Number(a.sceneIndex ?? 0))
    .map((s) => String(s.sceneName ?? ''))
    .filter(Boolean)
    .slice(0, MAX_SCENES);
}

/** Reads a trigger from a CustomEvent, whichever way the library hands it over. */
export function readTrigger(x: unknown): Trigger | null {
  if (!x || typeof x !== 'object') return null;
  let d = x as Record<string, unknown>;
  if (d.app === undefined && d.eventData && typeof d.eventData === 'object') d = d.eventData as Record<string, unknown>;
  if (d.app !== 'cue' || d.v !== 1) return null;
  if (d.type === 'stop') return { app: 'cue', v: 1, type: 'stop' };
  if (d.type === 'pad' && typeof d.id === 'string') return { app: 'cue', v: 1, type: 'pad', id: d.id, on: d.on !== false };
  if (d.type === 'phrase' && typeof d.id === 'string' && typeof d.lang === 'string') return { app: 'cue', v: 1, type: 'phrase', id: d.id, lang: d.lang };
  if (d.type === 'moment' && (d.id === 'nametag' || d.id === 'brb' || d.id === 'timer' || d.id === 'confetti'))
    return {
      app: 'cue',
      v: 1,
      type: 'moment',
      id: d.id,
      on: d.on !== false,
      name: typeof d.name === 'string' ? d.name : undefined,
      role: typeof d.role === 'string' ? d.role : undefined,
      finish: typeof d.finish === 'string' ? d.finish : undefined,
    };
  return null;
}

let obs: OBSWebSocket | null = null;
let want: { address: string; password: string } | null = null;
let attempt = 0;
let retry: ReturnType<typeof setTimeout> | undefined;

function clearLive() {
  obsScenes.value = [];
  obsProgram.value = '';
  obsRecording.value = false;
  obsReplay.value = false;
}

async function refresh(o: OBSWebSocket) {
  const list = await o.call('GetSceneList');
  obsScenes.value = sceneNames(list.scenes as { sceneName?: unknown; sceneIndex?: unknown }[]);
  obsProgram.value = String(list.currentProgramSceneName ?? '');
  obsRecording.value = (await o.call('GetRecordStatus')).outputActive;
  try {
    obsReplay.value = (await o.call('GetReplayBufferStatus')).outputActive;
  } catch {
    obsReplay.value = false; // no replay buffer set up in OBS
  }
}

function schedule() {
  if (!want) return;
  clearTimeout(retry);
  obsState.value = 'retrying';
  retry = setTimeout(() => {
    attempt++;
    void open();
  }, backoffMs(attempt));
}

async function open(): Promise<boolean> {
  if (!want) return false;
  clearTimeout(retry);
  obsState.value = attempt ? 'retrying' : 'connecting';
  const o = new OBSWebSocket();
  obs = o;
  let opened = false;
  o.on('ConnectionClosed', () => {
    if (obs !== o || !opened) return;
    obs = null;
    clearLive();
    attempt = 0;
    if (want) schedule();
    else obsState.value = 'off';
  });
  o.on('CurrentProgramSceneChanged', (e) => (obsProgram.value = e.sceneName));
  o.on('SceneListChanged', (e) => (obsScenes.value = sceneNames(e.scenes as { sceneName?: unknown; sceneIndex?: unknown }[])));
  o.on('SceneNameChanged', () => void refresh(o).catch(() => undefined));
  o.on('RecordStateChanged', (e) => (obsRecording.value = e.outputActive));
  o.on('ReplayBufferStateChanged', (e) => (obsReplay.value = e.outputActive));
  const { address, password } = want;
  try {
    await o.connect(address, password || undefined, { eventSubscriptions: EventSubscription.General | EventSubscription.Scenes | EventSubscription.Outputs });
    if (obs !== o) {
      void o.disconnect();
      return false;
    }
    opened = true;
    await refresh(o);
    attempt = 0;
    obsError.value = '';
    obsState.value = 'connected';
    return true;
  } catch (e) {
    if (obs === o) obs = null;
    void o.disconnect().catch(() => undefined);
    const code = (e as { code?: number }).code;
    if (code === 4009) {
      // Authentication failed: retrying won't help.
      obsError.value = 'auth';
      want = null;
      obsState.value = 'failed';
      return false;
    }
    obsError.value = 'unreachable';
    schedule();
    return false;
  }
}

/** Connects (from the Settings key, or at start-up when it was connected last time). */
export function connectObs(address: string, password: string): Promise<boolean> {
  disconnectObs();
  want = { address, password };
  attempt = 0;
  obsError.value = '';
  return open();
}

export function disconnectObs() {
  want = null;
  clearTimeout(retry);
  const o = obs;
  obs = null;
  if (o) void o.disconnect().catch(() => undefined);
  clearLive();
  obsState.value = 'off';
}

const connected = () => (obsState.value === 'connected' ? obs : null);

export function setScene(name: string) {
  void connected()?.call('SetCurrentProgramScene', { sceneName: name }).catch(() => undefined);
}

export function toggleObsRecord() {
  const o = connected();
  if (!o) return;
  void (obsRecording.value ? o.call('StopRecord') : o.call('StartRecord')).catch(() => undefined);
}

export function saveReplay() {
  if (!obsReplay.value) return;
  void connected()?.call('SaveReplayBuffer').catch(() => undefined);
}

/** Sends a trigger to the overlay. The caller checks the OBS output toggle. */
export function sendTrigger(t: Trigger) {
  void connected()?.call('BroadcastCustomEvent', { eventData: t }).catch(() => undefined);
}
