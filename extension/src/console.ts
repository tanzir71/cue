// Runs in the console tab's isolated world. Passes messages between the console page and the
// service worker. The console page says "ready" once its bridge is listening.
import { BRIDGE_V, CONSOLE_TAG, isObject, type ToConsole } from '../../src/bridge/protocol';
import { PORT } from './shared';

let port: chrome.runtime.Port | null = null;

function toPage(msg: ToConsole) {
  window.postMessage({ [CONSOLE_TAG]: 'ext', v: BRIDGE_V, msg }, location.origin);
}

function connect() {
  if (port) return;
  const p = chrome.runtime.connect({ name: PORT.console });
  port = p;
  p.onMessage.addListener((m: ToConsole) => toPage(m));
  p.onDisconnect.addListener(() => {
    port = null;
    // The service worker sleeps after a while. Come straight back, so it always knows this tab
    // is a console and doesn't open another one.
    setTimeout(connect, 500);
  });
}

addEventListener('message', (e: MessageEvent) => {
  if (e.source !== window || e.origin !== location.origin) return;
  const d = e.data as Record<string, unknown> | null;
  if (!d || d[CONSOLE_TAG] !== 'page' || d.v !== BRIDGE_V || !isObject(d.msg)) return;
  if (d.msg.type === 'ready') return connect();
  port?.postMessage(d.msg);
});

toPage({ type: 'hello' });
