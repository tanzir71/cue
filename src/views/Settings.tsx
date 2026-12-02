// Settings (console.md: not designed; a 340-wide scrollable sheet with the pad editor's fields).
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

export interface SettingsProps {
  version: string;
  mic: MicSettings;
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

function DevicePicker({ id, value, options, onChange, onOpen, emptyLabel }: { id: string; value: string; options: DeviceOption[]; onChange: (v: string) => void; onOpen: () => void; emptyLabel: string }) {
  const known = !value || options.some((o) => o.id === value);
  return (
    <select id={id} class="input" value={known ? value : ''} onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value)} onPointerDown={onOpen} onFocus={onOpen}>
      <option value="">{emptyLabel}</option>
      {options.map((o, i) => (
        <option key={o.id} value={o.id}>
          {o.label || `Output ${i + 1}`}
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
      <div class="sheet__knobs">
        <Knob label="Clean-up" value={m.knobs.cleanup} onChange={(v) => p.onKnob('cleanup', v)} defaultValue={60} />
        <Knob label="Gain" value={m.knobs.gain} onChange={(v) => p.onKnob('gain', v)} defaultValue={33} />
        <Knob label="Monitor" value={m.knobs.monitor} onChange={(v) => p.onKnob('monitor', v)} defaultValue={0} />
      </div>
      {m.monitorHint ? <p class="field__hint">Monitor sends your voice to your headphones. Use headphones to avoid echo.</p> : null}
      {m.tooLoud ? (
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

export function Settings(p: SettingsProps) {
  return (
    <Sheet title="Settings" onDone={p.onDone} class="sheet--scroll">
      <Field label="Microphone" id="set-mic">
        <DevicePicker id="set-mic" value={p.mic.value} options={p.mic.options} onChange={p.onMic} onOpen={p.onOpenPicker} emptyLabel="System default" />
        <MicControls p={p} />
      </Field>
      {p.headphones.available ? (
        <Field label="Headphones" id="set-headphones">
          <DevicePicker id="set-headphones" value={p.headphones.value} options={p.headphones.options} onChange={p.onHeadphones} onOpen={p.onOpenPicker} emptyLabel="System default" />
        </Field>
      ) : null}
      {p.call.available ? (
        <Field
          label="Call"
          id="set-call"
          hint={`To use ${brand.name} in desktop Zoom, Teams or Discord, install VB-CABLE (free, vb-cable.com), pick "CABLE Input" here, then choose "CABLE Output" as the microphone in your call app.`}
        >
          <DevicePicker id="set-call" value={p.call.value} options={p.call.options} onChange={p.onCall} onOpen={p.onOpenPicker} emptyLabel="Not set" />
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
      </Field>
    </Sheet>
  );
}
