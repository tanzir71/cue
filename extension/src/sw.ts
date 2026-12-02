// The extension's service worker: it introduces meeting pages to the console tab and gets out of
// the way. Media never passes through here; only the WebRTC handshake, the popup's Pill and the
// global shortcuts do. State is in memory: if the worker sleeps, the console and meeting tabs
// reconnect and links that were already up keep their media.
import { COMMANDS, readFromMeeting, readToConsole, type Command, type FromConsole, type PillState } from '../../src/bridge/protocol';
import { CONSOLE_URL, CONSOLE_WAIT_MS, PORT } from './shared';

type Port = chrome.runtime.Port;

const POPUP_URL = chrome.runtime.getURL('popup.html');
const FLOAT_URL = `${POPUP_URL}?float`;
/** A console that's only reconnecting after the worker slept gets this long before another opens. */
const GRACE_MS = 1000;

const consoles: Port[] = [];
const meetings = new Set<Port>();
const popups = new Set<Port>();
const routes = new Map<string, { meeting: Port; console: Port }>();
let state: PillState | null = null;
let waiters: ((p: Port | null) => void)[] = [];
let openedAt = 0;

const current = (): Port | null => consoles[consoles.length - 1] ?? null;
const isConsoleUrl = (u: string) => u.startsWith(CONSOLE_URL) && !u.startsWith(`${CONSOLE_URL}obs/`);

function waitForConsole(ms: number): Promise<Port | null> {
  const c = current();
  if (c) return Promise.resolve(c);
  return new Promise((resolve) => {
    const done = (p: Port | null) => {
      clearTimeout(timer);
      waiters = waiters.filter((w) => w !== done);
      resolve(p);
    };
    const timer = setTimeout(() => done(null), ms);
    waiters.push(done);
  });
}

/** The console tab, opening one (pinned, in the background) if there's none. */
async function getConsole(active = false): Promise<Port | null> {
  const c = await waitForConsole(GRACE_MS);
  if (c) return c;
  if (Date.now() - openedAt > CONSOLE_WAIT_MS) {
    openedAt = Date.now();
    await chrome.tabs.create({ url: CONSOLE_URL, pinned: true, active });
  }
  return waitForConsole(CONSOLE_WAIT_MS);
}

function tell(ports: Iterable<Port>, msg: unknown) {
  for (const p of ports) {
    try {
      p.postMessage(msg);
    } catch {
      /* gone */
    }
  }
}

/* ---------- Console tabs ---------- */

function addConsole(port: Port) {
  const first = consoles.length === 0;
  consoles.push(port);
  for (const w of [...waiters]) w(port);
  if (first) tell(meetings, { type: 'console', on: true });
  if (popups.size) port.postMessage({ type: 'watch', on: true });
  port.onMessage.addListener((m: FromConsole) => {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'state') {
      if (port !== current()) return;
      state = m.state;
      tell(popups, { type: 'state', state });
    } else if ((m.type === 'offer' || m.type === 'fail') && typeof m.id === 'string') {
      const r = routes.get(m.id);
      if (!r || r.console !== port) return;
      if (m.type === 'fail') routes.delete(m.id);
      tell([r.meeting], m);
    }
  });
  port.onDisconnect.addListener(() => {
    consoles.splice(consoles.indexOf(port), 1);
    for (const [id, r] of routes) {
      if (r.console !== port) continue;
      routes.delete(id);
      tell([r.meeting], { type: 'drop', id });
    }
    const next = current();
    if (!next) {
      state = null;
      tell(meetings, { type: 'console', on: false });
      tell(popups, { type: 'state', state: null });
    } else if (popups.size) next.postMessage({ type: 'watch', on: true });
  });
}

/* ---------- Meeting pages ---------- */

function addMeeting(port: Port) {
  meetings.add(port);
  port.onMessage.addListener(async (raw: unknown) => {
    const m = readFromMeeting(raw);
    if (!m) return;
    if (m.type === 'open') {
      const c = await getConsole();
      if (!c) return tell([port], { type: 'fail', id: m.id, reason: 'NoConsole' });
      routes.set(m.id, { meeting: port, console: c });
      return c.postMessage(m);
    }
    const r = routes.get(m.id);
    if (!r || r.meeting !== port) return;
    if (m.type === 'close') routes.delete(m.id);
    tell([r.console], m);
  });
  port.onDisconnect.addListener(() => {
    meetings.delete(port);
    for (const [id, r] of routes) {
      if (r.meeting !== port) continue;
      routes.delete(id);
      tell([r.console], { type: 'close', id });
    }
  });
}

/* ---------- The popup and the floating Pill ---------- */

async function focusConsole() {
  const tab = current()?.sender?.tab;
  if (tab?.id === undefined) return void getConsole(true);
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

function addPopup(port: Port) {
  popups.add(port);
  const c = current();
  if (c) c.postMessage({ type: 'watch', on: true });
  port.postMessage({ type: 'state', state: c ? state : null });
  port.onMessage.addListener((raw: unknown) => {
    if (raw && typeof raw === 'object' && (raw as { type?: unknown }).type === 'focus') return void focusConsole();
    const m = readToConsole(raw);
    if (!m || m.type !== 'action') return;
    current()?.postMessage(m);
    if (m.name === 'openDeck') void focusConsole();
  });
  port.onDisconnect.addListener(() => {
    popups.delete(port);
    if (!popups.size) current()?.postMessage({ type: 'watch', on: false });
  });
}

/** Ctrl+Shift+0 (set by the user): shows or hides the Pill in a small window of its own. */
async function pillWindow(show?: boolean) {
  const open = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.TAB], documentUrls: [FLOAT_URL] });
  if (open[0]) {
    if (show !== true) await chrome.windows.remove(open[0].windowId);
    return;
  }
  if (show !== false) await chrome.windows.create({ url: FLOAT_URL, type: 'popup', width: 660, height: 200, focused: true });
}

/* ---------- Wiring ---------- */

chrome.runtime.onConnect.addListener((port) => {
  const s = port.sender;
  if (s?.id !== chrome.runtime.id) return port.disconnect();
  const url = s.url ?? '';
  if (port.name === PORT.console && s.tab && isConsoleUrl(url)) addConsole(port);
  else if (port.name === PORT.meeting && s.tab) addMeeting(port);
  else if (port.name === PORT.popup && url.startsWith(POPUP_URL)) addPopup(port);
  else port.disconnect();
});

chrome.commands.onCommand.addListener(async (name) => {
  if (!(COMMANDS as readonly string[]).includes(name)) return;
  if (name === 'pill') return pillWindow();
  const had = !!current();
  const c = await getConsole();
  if (!c) return;
  c.postMessage({ type: 'command', name: name as Command });
  // No console was open: it opened pinned in the background, so show the Pill to go with it.
  if (!had) void pillWindow(true);
});
