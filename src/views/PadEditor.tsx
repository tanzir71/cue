// Pad editor (console.md, reference deck-editing-a-pad.png).
import { useRef } from 'preact/hooks';
import { PAD_KEYS, type PadMode } from '../content/factory';
import type { PadMeta } from '../state/persist';
import { Key, Knob, Segmented } from '../ui/controls';
import { Field, Sheet } from './Sheet';

export interface PadEditorProps {
  slot: number;
  meta?: PadMeta;
  /** Seconds, once known. */
  duration?: number;
  error?: string;
  busy?: boolean;
  onDone: () => void;
  onRename: (name: string) => void;
  onFile: (file: File) => void;
  onMode: (mode: PadMode) => void;
  onVolume: (v: number) => void;
  onAllow: (on: boolean) => void;
  onRemove: () => void;
}

const MODES: { value: PadMode; label: string }[] = [
  { value: 'oneshot', label: 'One-shot' },
  { value: 'loop', label: 'Loop' },
  { value: 'hold', label: 'Hold' },
  { value: 'toggle', label: 'Toggle' },
];

export const ACCEPT = '.wav,.mp3,.ogg,.m4a,audio/wav,audio/x-wav,audio/mpeg,audio/ogg,audio/mp4,audio/x-m4a';

const seconds = (s: number) => `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;

export function PadEditor(p: PadEditorProps) {
  const file = useRef<HTMLInputElement>(null);
  const meta = p.meta;
  const hasSound = !!meta?.source;
  const shortcut = PAD_KEYS[p.slot] ?? '';
  const nameId = `pad-name-${p.slot}`;
  let soundText = 'Choose a file';
  if (meta?.source.startsWith('factory:')) soundText = 'Built-in sound';
  else if (hasSound) soundText = meta?.fileName ?? 'Your sound';
  let soundMeta: string = p.busy ? 'Loading' : hasSound && p.duration ? seconds(p.duration) : hasSound ? '' : 'or drop one here';
  if (p.error) soundMeta = p.error;
  return (
    <Sheet title="Edit pad" onDone={p.onDone} onDropFile={p.onFile}>
      <Field label="Name" id={nameId}>
        <span class="input">
          <input id={nameId} type="text" value={meta?.name ?? ''} maxLength={24} autocomplete="off" spellcheck={false} onInput={(e) => p.onRename((e.currentTarget as HTMLInputElement).value)} />
          <span class="input__meta" aria-label={`Shortcut ${shortcut}`}>
            {shortcut}
          </span>
        </span>
      </Field>
      <Field label="Sound">
        <button type="button" class={`input${hasSound ? '' : ' input--empty'}`} onClick={() => file.current?.click()} aria-describedby={p.error ? `pad-err-${p.slot}` : undefined}>
          <span class="input__value">{soundText}</span>
          <span class="input__meta" id={`pad-err-${p.slot}`} role={p.error ? 'alert' : undefined}>
            {soundMeta}
          </span>
        </button>
        <input
          ref={file}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            const f = (e.currentTarget as HTMLInputElement).files?.[0];
            if (f) p.onFile(f);
            (e.currentTarget as HTMLInputElement).value = '';
          }}
        />
      </Field>
      <Field label="Plays as">
        <Segmented<PadMode> fill label="Plays as" value={meta?.mode ?? 'oneshot'} onChange={p.onMode} options={MODES} />
      </Field>
      <div class="sheet__row">
        <Knob label="Volume" value={meta?.volume ?? 85} defaultValue={85} onChange={p.onVolume} />
        <div class="sheet__col">
          <Key label="Allowed in calls" toggle on={meta?.allowInCalls ?? true} wide onClick={() => p.onAllow(!(meta?.allowInCalls ?? true))} />
          <p class="field__hint">Turn off to keep this pad in your headphones, even while live.</p>
        </div>
      </div>
      {hasSound ? (
        <button type="button" class="text-button" onClick={p.onRemove}>
          Remove sound
        </button>
      ) : null}
    </Sheet>
  );
}
