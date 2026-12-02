// Pieces shared by the Deck and the Desk.
import { PAD_KEYS } from '../content/factory';
import { BleepKey, Key, Meter, Pad } from '../ui/controls';
import { PhraseGrid, PhrasePad } from '../ui/phrases';
import type { ConsoleActions, ConsoleData } from './types';
import { VOICES } from './types';

export function PadGrid({ d, a }: { d: ConsoleData; a?: ConsoleActions }) {
  return (
    <div class="pad-grid" role="group" aria-label={`Pads, ${d.bankLabels[d.bank] ?? 'Bank A'}`}>
      {d.pads.map((p) => (
        <Pad
          key={p.slot}
          pad={{ ...p, shortcut: p.shortcut || PAD_KEYS[p.slot] || '' }}
          onDown={a?.padDown ? () => a.padDown!(p.slot) : undefined}
          onUp={a?.padUp ? () => a.padUp!(p.slot) : undefined}
          onMenu={a?.editPad ? (el) => a.editPad!(p.slot, el) : undefined}
          onDrop={a?.dropOnPad ? (f) => a.dropOnPad!(p.slot, f) : undefined}
        />
      ))}
    </div>
  );
}

export function Bleep({ d, a, height, fill }: { d: ConsoleData; a?: ConsoleActions; height?: number; fill?: boolean }) {
  return <BleepKey held={d.bleeping} height={height} fill={fill} onDown={a?.bleepDown} onUp={a?.bleepUp} />;
}

/** The Deck's mic row: Mute, the meter (or the mic's first-run and error states), and the voice key. */
export function MicRow({ d, a }: { d: ConsoleData; a?: ConsoleActions }) {
  const voice = VOICES.find((v) => v.id === d.voice)?.label ?? 'Natural';
  let middle;
  if (d.mic === 'on') middle = <Meter level={d.level} fill label="Mic level" />;
  else if (d.mic === 'denied')
    middle = (
      <span class="mic-row__note ui-label">
        Mic blocked. Allow it in the address bar, then try again.
        <Key label="Try again" onClick={a?.micOn} />
      </span>
    );
  else if (d.mic === 'none') middle = <span class="mic-row__note ui-label">No microphone found. Plug one in and try again.</span>;
  else middle = <Key label="Turn on mic" fill onClick={a?.micOn} disabled={!a?.micOn} />;
  return (
    <div class="mic-row">
      <Key label="Mute" on={d.muted} toggle onClick={a?.toggleMute} keyshortcuts="M" />
      {middle}
      <Key
        label={`${voice} voice`}
        on={d.voice !== 'natural'}
        onDown={a?.voiceDown ? () => a.voiceDown!('next') : undefined}
        onUp={a?.voiceUp ? () => a.voiceUp!('next') : undefined}
        title="Tap to keep the next voice. Hold to borrow it."
      />
    </div>
  );
}

export function PhraseKeys({ d, a, cols, rows, keyHeight }: { d: ConsoleData; a?: ConsoleActions; cols: number; rows: number; keyHeight?: number }) {
  if (d.phraseError)
    return (
      <div class="phrase-error">
        <p class="ui-label">Phrases didn’t load. Check your connection and try again.</p>
        <Key label="Try again" onClick={a?.retryPhrases} />
      </div>
    );
  const classes = [!d.meanings && 'no-meanings', !d.sayIt && 'no-say'].filter(Boolean).join(' ');
  return (
    <PhraseGrid deps={[d.lang, d.category, d.phrases.length]} class={classes} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: keyHeight ? undefined : `repeat(${rows}, minmax(0, 1fr))` }}>
      {d.phrases.map((v, i) => (
        <PhrasePad
          key={v.item.id}
          view={{ ...v, shortcut: v.shortcut ?? String(i + 1) }}
          height={keyHeight}
          onDown={a?.phraseDown}
          onMenu={a?.phraseMenu}
          onDragStart={a?.phraseDragStart}
        />
      ))}
    </PhraseGrid>
  );
}

export const PAD_SHORTCUT_LABEL = (slot: number) => PAD_KEYS[slot] ?? '';
