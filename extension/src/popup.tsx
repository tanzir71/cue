// The toolbar popup (and the floating Pill window, `popup.html?float`): the Pill with the Me only /
// Live switch. It's a remote for the console tab, which keeps the only engine; it plays nothing.
import { signal } from '@preact/signals';
import { render } from 'preact';
import type { PillState } from '../../src/bridge/protocol';
import { RemotePill, type RemoteLink } from '../../src/views/RemotePill';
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

const link: RemoteLink = {
  state,
  act: (name, arg) => port?.postMessage({ type: 'action', name, ...(arg === undefined ? {} : { arg }) }),
  openConsole: () => port?.postMessage({ type: 'focus' }),
};

if (location.search.includes('float')) document.body.classList.add('float');
render(<RemotePill link={link} />, document.getElementById('popup')!);
