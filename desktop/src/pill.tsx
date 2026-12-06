// Cue for Windows: the Pill window, always on top of Slack, Zoom or Teams. Like the extension's
// popup it is a remote: its keys go to the console (src/app/desktop.ts), which keeps the only engine,
// and the console's state comes back. The window fits the Pill and moves when dragged.
import { effect, signal } from '@preact/signals';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { render } from 'preact';
import type { PillState } from '../../src/bridge/protocol';
import { RemotePill, type RemoteLink } from '../../src/views/RemotePill';
import '../../src/styles/fonts.css';
import '../../src/styles/remote.css';

const TO_CONSOLE = 'cue:to-console';
const FROM_CONSOLE = 'cue:from-console';

/** undefined until the console answers. */
const state = signal<PillState | null | undefined>(undefined);

void listen<{ type?: string; state?: PillState }>(FROM_CONSOLE, (e) => {
  if (e.payload?.type === 'state' && e.payload.state) state.value = e.payload.state;
}).then(() => emit(TO_CONSOLE, { type: 'watch', on: true }));

const showConsole = () => void invoke('show_console');

const link: RemoteLink = {
  state,
  act: (name, arg) => {
    void emit(TO_CONSOLE, { type: 'action', name, ...(arg === undefined ? {} : { arg }) });
    if (name === 'openDeck') showConsole();
  },
  openConsole: showConsole,
};

const root = document.getElementById('pill')!;
render(<RemotePill link={link} drag />, root);

// The window is exactly the Pill and its switch.
let last = '';
function fit(el: Element) {
  const r = el.getBoundingClientRect();
  const w = Math.ceil(r.width);
  const h = Math.ceil(r.height);
  if (w < 40 || h < 40 || `${w}x${h}` === last) return;
  last = `${w}x${h}`;
  void invoke('fit', { w, h });
}
const sizes = new ResizeObserver((entries) => entries.forEach((e) => fit(e.target)));
let watched: Element | null = null;
effect(() => {
  void state.value;
  requestAnimationFrame(() => {
    const el = root.firstElementChild;
    if (!el || el === watched) return;
    if (watched) sizes.unobserve(watched);
    sizes.observe(el);
    watched = el;
  });
});
