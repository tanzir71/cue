// Pill: 596 x 68. Mute, bleep, four pads, level and the Deck key.
import { Meter, MiniPad, Wordmark } from '../ui/controls';
import type { ConsoleActions, ConsoleData } from './types';

export function Pill({ d, a, padsOnly }: { d: ConsoleData; a?: ConsoleActions; padsOnly?: boolean }) {
  const pads = (
    <div class="pill__group" role="group" aria-label="Pads">
      {d.pillPads.map((p, i) => (
        <MiniPad
          key={i}
          label={p.state === 'empty' ? 'Add' : p.label.slice(0, 9)}
          ariaLabel={p.label}
          on={p.state === 'playing' || p.state === 'looping'}
          empty={p.state === 'empty'}
          onDown={a?.pillPadDown ? () => a.pillPadDown!(i) : undefined}
          onUp={a?.pillPadUp ? () => a.pillPadUp!(i) : undefined}
        />
      ))}
    </div>
  );
  if (padsOnly) return <div class="console pill pill--pads chassis">{pads}</div>;
  return (
    <div class="console pill chassis">
      <div class="pill__brand">
        <Wordmark mode={d.wordmarkLive ? 'live' : 'off'} onClick={a?.openMenu} />
      </div>
      <div class="pill__group">
        <MiniPad label="Mute" on={d.muted} toggle onClick={a?.toggleMute} />
        <MiniPad label="#@!" big ariaLabel="Bleep" on={d.bleeping} onDown={a?.bleepDown} onUp={a?.bleepUp} />
      </div>
      {pads}
      <div class="pill__level">
        <Meter level={d.level} width={56} label={d.mic === 'on' ? 'Mic level' : 'Output level'} />
        <MiniPad label="Deck" ariaLabel="Open the Deck" onClick={a?.openDeck} />
      </div>
    </div>
  );
}
