// The toolbar popup (and the floating Pill window, `popup.html?float`): the Pill with the Me only /
// Live switch. It's a remote for the console tab, which keeps the only engine; it plays nothing.
import { signal } from '@preact/signals';
import { render } from 'preact';
import type { PillState, RemoteAction } from '../../src/bridge/protocol';
import type { PadMode } from '../../src/content/factory';
import { Key, LiveSwitch } from '../../src/ui/controls';
import { Pill } from '../../src/views/Pill';
import type { ConsoleActions, ConsoleData } from '../../src/views/types';
import { PORT } from './shared';
import '../../src/styles/fonts.css';
import './popup.css';

/** undefined while connecting, null when no console tab is open. */
const state = signal<PillState | null | undefined>(undefined);
let port: chrome.runtime.Port | null = null;

function connect() {
  const p = chrome.runtime.connect({ name: PORT.popup });
  port = p;
  p.onMessage.addListener((m: { type?: string; state?: PillState | null }) => {
    if (m?.type === 'state') state.value = m.state ?? null;
  });
  p.onDisconnect.addListener(() => {
    port = null;
    setTimeout(connect, 300);
  });
}
connect();

const act = (name: RemoteAction, arg?: number | boolean) => port?.postMessage({ type: 'action', name, ...(arg === undefined ? {} : { arg }) });

const actions: ConsoleActions = {
  pillPadDown: (i) => act('pillPadDown', i),
  pillPadUp: (i) => act('pillPadUp', i),
  bleepDown: () => act('bleepDown'),
  bleepUp: () => act('bleepUp'),
  toggleMute: () => act('toggleMute'),
  openDeck: () => act('openDeck'),
  openMenu: () => port?.postMessage({ type: 'focus' }),
};

function view(s: PillState): ConsoleData {
  return { ...s, pillPads: s.pillPads.map((p) => ({ ...p, mode: p.mode as PadMode })) } as unknown as ConsoleData;
}

function Popup() {
  const s = state.value;
  if (s === undefined) return <div class="popup" />;
  if (s === null) {
    return (
      <div class="popup popup--empty" data-finish="cobalt">
        <p class="popup__note t-body-m">The console isn’t open.</p>
        <Key label="Open the console" onClick={() => port?.postMessage({ type: 'focus' })} />
      </div>
    );
  }
  return (
    <div class="popup" data-finish={s.finish}>
      <Pill d={view(s)} a={actions} />
      <div class="popup__row">
        <LiveSwitch live={s.live} onChange={(on) => act('setLive', on)} />
      </div>
    </div>
  );
}

if (location.search.includes('float')) document.body.classList.add('float');
render(<Popup />, document.getElementById('popup')!);
