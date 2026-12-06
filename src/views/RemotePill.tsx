// The Pill as a remote for the console, which keeps the only engine and plays everything. Used by the
// extension's toolbar popup and floating window, and by the desktop app's Pill window. Its keys send
// actions to the console; the console sends its state back.
import type { Signal } from '@preact/signals';
import type { PillState, RemoteAction } from '../bridge/protocol';
import type { PadMode } from '../content/factory';
import { Key, LiveSwitch } from '../ui/controls';
import { Pill } from './Pill';
import type { ConsoleActions, ConsoleData } from './types';

export interface RemoteLink {
  /** undefined while connecting, null when there's no console to talk to. */
  state: Signal<PillState | null | undefined>;
  act(name: RemoteAction, arg?: number | boolean): void;
  /** Brings the console forward (the wordmark, and "Open the console"). */
  openConsole(): void;
}

function view(s: PillState): ConsoleData {
  return { ...s, pillPads: s.pillPads.map((p) => ({ ...p, mode: p.mode as PadMode })) } as unknown as ConsoleData;
}

/** `drag`: the desktop Pill window moves when dragged by anything that isn't a control. */
export function RemotePill({ link, drag = false }: { link: RemoteLink; drag?: boolean }) {
  const dragRegion = drag ? { 'data-tauri-drag-region': 'deep' } : {};
  const s = link.state.value;
  if (s === undefined) return <div class="popup" {...dragRegion} />;
  if (s === null) {
    return (
      <div class="popup popup--empty" data-finish="cobalt">
        <p class="popup__note t-body-m">The console isn’t open.</p>
        <Key label="Open the console" onClick={link.openConsole} />
      </div>
    );
  }
  const actions: ConsoleActions = {
    pillPadDown: (i) => link.act('pillPadDown', i),
    pillPadUp: (i) => link.act('pillPadUp', i),
    bleepDown: () => link.act('bleepDown'),
    bleepUp: () => link.act('bleepUp'),
    toggleMute: () => link.act('toggleMute'),
    openDeck: () => link.act('openDeck'),
    openMenu: link.openConsole,
  };
  return (
    <div class="popup" data-finish={s.finish} {...dragRegion}>
      <Pill d={view(s)} a={actions} />
      <div class="popup__row">
        <LiveSwitch live={s.live} onChange={(on) => link.act('setLive', on)} />
      </div>
    </div>
  );
}
