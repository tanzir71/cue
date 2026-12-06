// Settings (console.md: not designed; a 340-wide scrollable sheet with the pad editor's fields).
import { useState } from 'preact/hooks';
import { brand } from '../brand';
import { Key, Knob } from '../ui/controls';
import { Field, Sheet } from './Sheet';
import type { MicState } from './types';

export interface DeviceOption {
  id: string;
  label: string;
}

export interface MicSettings {
  value: string;
  options: DeviceOption[];
  state: MicState;
  knobs: { cleanup: number; gain: number; monitor: number };
  monitorHint: boolean;
  tooLoud: boolean;
}

export interface CameraSettings {
  value: string;
  options: DeviceOption[];
  state: 'off' | 'starting' | 'on' | 'denied' | 'none';
}

export interface ObsSettings {
  address: string;
  password: string;
  state: 'off' | 'connecting' | 'connected' | 'retrying' | 'failed';
  error: '' | 'auth' | 'unreachable';
}

/** Cue for Windows only. */
export interface DesktopSettings {
  startWithWindows: boolean;
  onStartWithWindows: (on: boolean) => void;
  /** VB-CABLE is installed. */
  cable: boolean;
  onGetCable: () => void;
  /** A newer version on the site, or ''. */
  newVersion: string;
  onDownload: () => void;
}

export interface SettingsProps {
  version: string;
  mic: MicSettings;
  /** The Desk shows the mic knobs itself, so Settings leaves them out there. */
  knobsHere: boolean;
  camera?: CameraSettings;
  onCamera?: (id: string) => void;
  onCameraOn?: () => void;
  onCameraOff?: () => void;
  onOpenCameraPicker?: () => void;
  nameTag?: { name: string; role: string };
  onNameTag?: (patch: Partial<{ name: string; role: string }>) => void;
  obs?: ObsSettings;
  onObs?: (patch: Partial<{ address: string; password: string }>) => void;
  onObsConnect?: (connected: boolean) => void;
  onCopySource?: (el: HTMLElement) => Promise<boolean>;
  onMic: (id: string) => void;
  onMicOn: () => void;
  onMicOff: () => void;
  onKnob: (k: 'cleanup' | 'gain' | 'monitor', v: number) => void;
  headphones: { value: string; options: DeviceOption[]; available: boolean };
  call: { value: string; options: DeviceOption[]; available: boolean };
  onDone: () => void;
  /** Called when a device picker is opened, so permission is asked only then. */
  onOpenPicker: () => void;
  onHeadphones: (id: string) => void;
  onCall: (id: string) => void;
  base: string;
  desktop?: DesktopSettings;
  /** Shortcuts that work from any app (Cue for Windows). */
  globalShortcuts?: [string, string][];
}

export const SHORTCUTS: [string, string][] = [
  ['1–4, Q–R, A–F, Z–V', 'Pads in the Sounds board (current bank)'],
  ['1–8', 'Phrases in the Phrases board'],
  ['[ and ]', 'Previous or next bank (Sounds) or category (Phrases)'],
  ['B', 'Switch board'],
  ['Space (hold)', 'Bleep'],
  ['M', 'Mute'],
  ['Shift+L', 'Me only or Live to call'],
  ['Esc', 'Stop all sounds'],
  ['Alt+1 to Alt+6', 'Voices: tap keeps, hold borrows'],
  ['Shift + a pad key', 'Edit that pad'],
];

function DevicePicker({ id, value, options, onChange, onOpen, emptyLabel, noun = 'Output' }: { id: string; value: string; options: DeviceOption[]; onChange: (v: string) => void; onOpen: () => void; emptyLabel: string; noun?: string }) {
  const known = !value || options.some((o) => o.id === value);
  return (
    <select id={id} class="input" value={known ? value : ''} onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value)} onPointerDown={onOpen} onFocus={onOpen}>
      <option value="">{emptyLabel}</option>
      {options.map((o, i) => (
        <option key={o.id} value={o.id}>
          {o.label || `${noun} ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

/** The mic's state, then the Desk's three knobs (the Desk itself arrives in M5). */
function MicControls({ p }: { p: SettingsProps }) {
  const m = p.mic;
  if (m.state === 'denied')
    return (
      <div class="sheet__mic-note">
        <p class="field__hint">Mic blocked. Allow it in the address bar, then try again.</p>
        <Key label="Try again" onClick={p.onMicOn} />
      </div>
    );
  if (m.state === 'none')
    return (
      <div class="sheet__mic-note">
        <p class="field__hint">No microphone found. Plug one in and try again.</p>
        <Key label="Try again" onClick={p.onMicOn} />
      </div>
    );
  if (m.state !== 'on') return <Key label="Turn on mic" wide onClick={p.onMicOn} disabled={m.state === 'asking'} />;
  return (
    <>
      {p.knobsHere ? (
      <div class="sheet__knobs">
        <Knob label="Clean-up" value={m.knobs.cleanup} onChange={(v) => p.onKnob('cleanup', v)} defaultValue={60} />
        <Knob label="Gain" value={m.knobs.gain} onChange={(v) => p.onKnob('gain', v)} defaultValue={33} />
        <Knob label="Monitor" value={m.knobs.monitor} onChange={(v) => p.onKnob('monitor', v)} defaultValue={0} />
      </div>
      ) : null}
      {m.monitorHint && p.knobsHere ? <p class="field__hint">Monitor sends your voice to your headphones. Use headphones to avoid echo.</p> : null}
      {m.tooLoud && p.knobsHere ? (
        <p class="field__hint field__hint--ink" role="status">
          Too loud
        </p>
      ) : null}
      <button type="button" class="text-button" onClick={p.onMicOff}>
        Turn off mic
      </button>
    </>
  );
}

function CameraControls({ p, c }: { p: SettingsProps; c: CameraSettings }) {
  if (c.state === 'denied' || c.state === 'none')
    return (
      <div class="sheet__mic-note">
        <p class="field__hint">{c.state === 'denied' ? 'Camera blocked. Allow it in the address bar, then try again.' : 'No camera found. Plug one in and try again.'}</p>
        <Key label="Try again" onClick={p.onCameraOn} />
      </div>
    );
  if (c.state !== 'on') return <Key label="Turn on camera" wide onClick={p.onCameraOn} disabled={c.state === 'starting'} />;
  return (
    <button type="button" class="text-button" onClick={p.onCameraOff}>
      Turn off camera
    </button>
  );
}

const OBS_KEY = { off: 'Connect', failed: 'Connect', connecting: 'Connecting', retrying: 'Connecting', connected: 'Connected' } as const;

function ObsField({ p, o }: { p: SettingsProps; o: ObsSettings }) {
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const connected = o.state === 'connected';
  return (
    <Field label="OBS" id="set-obs">
      <input
        id="set-obs"
        class="input"
        type="text"
        inputMode="url"
        spellcheck={false}
        autoComplete="off"
        value={o.address}
        aria-label="OBS address"
        onInput={(e) => p.onObs?.({ address: (e.currentTarget as HTMLInputElement).value })}
      />
      <input
        class="input"
        type="password"
        autoComplete="off"
        placeholder="Password"
        value={o.password}
        aria-label="OBS password"
        onInput={(e) => p.onObs?.({ password: (e.currentTarget as HTMLInputElement).value })}
      />
      <Key label={OBS_KEY[o.state]} wide toggle on={connected} onClick={() => p.onObsConnect?.(connected)} />
      {o.state === 'retrying' ? (
        <p class="field__hint field__hint--ink" role="status">
          Can’t reach OBS. Trying again.
        </p>
      ) : o.error === 'auth' ? (
        <p class="field__hint field__hint--ink" role="status">
          OBS didn’t accept the password.
        </p>
      ) : null}
      <p class="field__hint">In OBS, turn on Tools &gt; WebSocket Server Settings. Your browser may ask to allow access to devices on your local network; allow it so {brand.name} can reach OBS.</p>
      <Key
        label="Copy browser source URL"
        wide
        onClick={async (el) => {
          const ok = (await p.onCopySource?.(el)) ?? false;
          setCopied(ok ? 'yes' : 'no');
        }}
      />
      {copied ? (
        <p class="field__hint" role="status">
          {copied === 'yes' ? 'Copied.' : 'Can’t copy here. Select the text and copy it instead.'}
        </p>
      ) : null}
      <p class="field__hint">
        {p.desktop
          ? 'Sounds you added yourself reach OBS through your desktop audio.'
          : 'Sounds you added yourself reach OBS through your browser’s audio. On Windows, add an Application Audio Capture source for Chrome or Edge.'}
      </p>
    </Field>
  );
}

function callHint(d: DesktopSettings | undefined): string {
  if (!d) return `To use ${brand.name} in desktop Zoom, Teams or Discord, install VB-CABLE (free, vb-cable.com), pick "CABLE Input" here, then choose "CABLE Output" as the microphone in your call app.`;
  if (d.cable) return `Slack, Zoom and Teams hear this through VB-CABLE. Keep "CABLE Input" here, and choose "CABLE Output" as the microphone in your call app.`;
  return `Slack, Zoom and Teams hear ${brand.name} through VB-CABLE, a free virtual cable. Install it, then choose "CABLE Output" as the microphone in your call app.`;
}

export function Settings(p: SettingsProps) {
  return (
    <Sheet title="Settings" onDone={p.onDone} class="sheet--scroll">
      <Field label="Microphone" id="set-mic">
        <DevicePicker id="set-mic" value={p.mic.value} options={p.mic.options} onChange={p.onMic} onOpen={p.onOpenPicker} emptyLabel="System default" noun="Microphone" />
        <MicControls p={p} />
      </Field>
      {p.camera ? (
        <Field label="Camera" id="set-camera">
          <DevicePicker id="set-camera" value={p.camera.value} options={p.camera.options} onChange={(id) => p.onCamera?.(id)} onOpen={() => p.onOpenCameraPicker?.()} emptyLabel="System default" noun="Camera" />
          <CameraControls p={p} c={p.camera} />
        </Field>
      ) : null}
      {p.nameTag ? (
        <Field label="Name tag" id="set-tag-name">
          <input
            id="set-tag-name"
            class="input"
            type="text"
            maxLength={60}
            value={p.nameTag.name}
            aria-label="Name"
            onInput={(e) => p.onNameTag?.({ name: (e.currentTarget as HTMLInputElement).value })}
          />
          <input
            class="input"
            type="text"
            maxLength={80}
            placeholder="Role"
            value={p.nameTag.role}
            aria-label="Role"
            onInput={(e) => p.onNameTag?.({ role: (e.currentTarget as HTMLInputElement).value })}
          />
        </Field>
      ) : null}
      {p.headphones.available ? (
        <Field label="Headphones" id="set-headphones">
          <DevicePicker id="set-headphones" value={p.headphones.value} options={p.headphones.options} onChange={p.onHeadphones} onOpen={p.onOpenPicker} emptyLabel="System default" />
        </Field>
      ) : null}
      {p.call.available ? (
        <Field label="Call" id="set-call" hint={callHint(p.desktop)}>
          <DevicePicker id="set-call" value={p.call.value} options={p.call.options} onChange={p.onCall} onOpen={p.onOpenPicker} emptyLabel="Not set" />
          {p.desktop && !p.desktop.cable ? <Key label="Get VB-CABLE" wide onClick={p.desktop.onGetCable} /> : null}
        </Field>
      ) : null}
      {p.desktop ? (
        <Field label="Windows">
          <Key label="Start with Windows" wide toggle on={p.desktop.startWithWindows} onClick={() => p.desktop?.onStartWithWindows(!p.desktop.startWithWindows)} />
          <p class="field__hint">{brand.name} starts in the tray, ready for the first call.</p>
        </Field>
      ) : null}
      {p.obs ? <ObsField p={p} o={p.obs} /> : null}
      {p.globalShortcuts ? (
        <Field label="In any app">
          <dl class="shortcuts">
            {p.globalShortcuts.map(([k, v]) => (
              <div class="shortcuts__row" key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Field>
      ) : null}
      <Field label="Keyboard">
        <dl class="shortcuts">
          {SHORTCUTS.map(([k, v]) => (
            <div class="shortcuts__row" key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Field>
      <Field label="About">
        <p class="about">
          {brand.name} {p.version}
          <span aria-hidden="true"> · </span>
          <a href={brand.repoUrl} target="_blank" rel="noopener">
            Source
          </a>
          <span aria-hidden="true"> · </span>
          <a href={`${p.base}credits/`} target="_blank" rel="noopener">
            Sound credits
          </a>
        </p>
        {p.desktop?.newVersion ? (
          <div class="sheet__mic-note">
            <p class="field__hint field__hint--ink" role="status">
              Version {p.desktop.newVersion} is out.
            </p>
            <Key label="Download" onClick={p.desktop.onDownload} />
          </div>
        ) : null}
      </Field>
    </Sheet>
  );
}
