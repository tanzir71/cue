// The call extension's bridge (docs/build/extension.md, bridge A): the console tab keeps the only
// engine and sends its call mix and camera output to a meeting page over a WebRTC link that never
// leaves this computer. The extension relays the handshake. Shared by the console and the extension.

/** The devices the extension adds to a meeting's pickers. */
export const CUE_CAMERA = { deviceId: 'cue-camera', label: 'Cue Camera', kind: 'videoinput', groupId: 'cue' } as const;
export const CUE_MIC = { deviceId: 'cue-mic', label: 'Cue Mic', kind: 'audioinput', groupId: 'cue' } as const;

/** Marks window messages between the console page and the extension's content script. */
export const CONSOLE_TAG = 'cue-console';
/** The protocol version. A console and an extension that disagree don't talk. */
export const BRIDGE_V = 1;

/** Global shortcuts (desktop-apps.md, layer 3). The service worker handles `pill` itself. */
export const COMMANDS = ['pad-1', 'pad-2', 'pad-3', 'pad-4', 'bleep', 'stop', 'mute', 'category', 'live', 'pill'] as const;
export type Command = (typeof COMMANDS)[number];

/** The Pill's actions the popup may call in the console. Nothing else is accepted. */
export const REMOTE_ACTIONS = ['pillPadDown', 'pillPadUp', 'bleepDown', 'bleepUp', 'toggleMute', 'setLive', 'openDeck'] as const;
export type RemoteAction = (typeof REMOTE_ACTIONS)[number];

/** What the popup needs to draw the Pill. */
export interface PillState {
  live: boolean;
  muted: boolean;
  bleeping: boolean;
  level: number;
  mic: 'off' | 'asking' | 'on' | 'denied' | 'none';
  wordmarkLive: boolean;
  finish: string;
  pillPads: { label: string; shortcut: string; mode: string; state: 'idle' | 'playing' | 'looping' | 'empty'; slot: number }[];
}

/** Extension to console page. */
export type ToConsole =
  | { type: 'hello' }
  | { type: 'open'; id: string; audio: boolean; video: boolean }
  | { type: 'answer'; id: string; sdp: string }
  | { type: 'close'; id: string }
  | { type: 'command'; name: Command }
  | { type: 'action'; name: RemoteAction; arg?: number | boolean }
  | { type: 'watch'; on: boolean };

/** Console page to extension. */
export type FromConsole =
  | { type: 'ready' }
  | { type: 'offer'; id: string; sdp: string }
  | { type: 'fail'; id: string; reason: string }
  | { type: 'state'; state: PillState };

/** A meeting page's patch to the extension. */
export type FromMeeting =
  | { type: 'open'; id: string; audio: boolean; video: boolean }
  | { type: 'answer'; id: string; sdp: string }
  | { type: 'close'; id: string };

/** The extension to a meeting page's patch. */
export type ToMeeting =
  | { type: 'offer'; id: string; sdp: string }
  | { type: 'fail'; id: string; reason: string }
  | { type: 'drop'; id: string }
  | { type: 'console'; on: boolean };

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);
const isSdp = (v: unknown): v is string => typeof v === 'string' && v.length < 64_000 && v.startsWith('v=0');

/** Checks a message from the extension before the console acts on it. */
export function readToConsole(m: unknown): ToConsole | null {
  if (!isObject(m)) return null;
  switch (m.type) {
    case 'hello':
      return { type: 'hello' };
    case 'open':
      return isId(m.id) ? { type: 'open', id: m.id, audio: m.audio === true, video: m.video === true } : null;
    case 'answer':
      return isId(m.id) && isSdp(m.sdp) ? { type: 'answer', id: m.id, sdp: m.sdp } : null;
    case 'close':
      return isId(m.id) ? { type: 'close', id: m.id } : null;
    case 'command':
      return (COMMANDS as readonly unknown[]).includes(m.name) ? { type: 'command', name: m.name as Command } : null;
    case 'action':
      if (!(REMOTE_ACTIONS as readonly unknown[]).includes(m.name)) return null;
      if (m.arg !== undefined && typeof m.arg !== 'number' && typeof m.arg !== 'boolean') return null;
      return { type: 'action', name: m.name as RemoteAction, ...(m.arg !== undefined ? { arg: m.arg as number | boolean } : {}) };
    case 'watch':
      return { type: 'watch', on: m.on === true };
    default:
      return null;
  }
}

/** Checks a message from a meeting page before the extension relays it. */
export function readFromMeeting(m: unknown): FromMeeting | null {
  if (!isObject(m)) return null;
  if (m.type === 'open' && isId(m.id)) return { type: 'open', id: m.id, audio: m.audio === true, video: m.video === true };
  if (m.type === 'answer' && isId(m.id) && isSdp(m.sdp)) return { type: 'answer', id: m.id, sdp: m.sdp };
  if (m.type === 'close' && isId(m.id)) return { type: 'close', id: m.id };
  return null;
}

/** Reads `deviceId` out of a getUserMedia constraint (a string, `{exact}` or `{ideal}`, or a list). */
export function wantedDevice(c: boolean | MediaTrackConstraints | undefined): string | null {
  if (!c || c === true) return null;
  const d = c.deviceId;
  const first = (v: unknown): string | null => (typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : null);
  if (typeof d === 'string' || Array.isArray(d)) return first(d);
  if (isObject(d)) return first(d.exact) ?? first(d.ideal);
  return null;
}

/** Lower latency for the link: 10 ms Opus packets, no comfort noise, a high bitrate. Loopback only. */
export function tuneSdp(sdp: string): string {
  return sdp.replace(/a=fmtp:(\d+) (.*useinbandfec=1.*)/g, (line, pt: string, params: string) => {
    if (params.includes('maxaveragebitrate')) return line;
    return `a=fmtp:${pt} ${params};maxaveragebitrate=128000;stereo=0;usedtx=0`;
  });
}

/** The answer asks for 10 ms audio packets (Chrome sends what the far end's `a=ptime` asks for). */
export function lowLatencyAnswer(sdp: string): string {
  const eol = sdp.includes('\r\n') ? '\r\n' : '\n';
  return sdp
    .split(/(?=^m=)/m)
    .map((section) => (section.startsWith('m=audio') && !/^a=ptime:/m.test(section) ? `${section.replace(/\s*$/, '')}${eol}a=ptime:10${eol}` : section))
    .join('');
}
