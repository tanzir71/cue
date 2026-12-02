// Runs in the meeting page's isolated world. Passes the patch's link requests to the service worker
// and the answers back. A page can only get Cue Mic or Cue Camera if the browser has already
// allowed it the mic or camera: the check happens here, where the page can't fake it.
import { readFromMeeting, type ToMeeting } from '../../src/bridge/protocol';
import { MEETING_TAG, PORT } from './shared';

let port: chrome.runtime.Port | null = null;
/** Link ids this frame has asked for; the port stays up while there are any. */
const ids = new Set<string>();

function toPage(msg: ToMeeting) {
  window.postMessage({ [MEETING_TAG]: 'ext', msg }, '*');
}

function connect(): chrome.runtime.Port {
  if (port) return port;
  const p = chrome.runtime.connect({ name: PORT.meeting });
  port = p;
  p.onMessage.addListener((m: ToMeeting) => {
    if (!m || typeof m !== 'object') return;
    if ((m.type === 'fail' || m.type === 'drop') && typeof m.id === 'string') ids.delete(m.id);
    toPage(m);
  });
  p.onDisconnect.addListener(() => {
    port = null;
    // The service worker went to sleep or restarted. Links keep their media; come back so the
    // extension still knows this page is in a call.
    if (ids.size) setTimeout(connect, 500);
  });
  return p;
}

async function granted(name: 'microphone' | 'camera'): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: name as PermissionName })).state === 'granted';
  } catch {
    return false;
  }
}

addEventListener('message', async (e: MessageEvent) => {
  if (e.source !== window) return;
  const d = e.data as Record<string, unknown> | null;
  if (!d || d[MEETING_TAG] !== 'main') return;
  const m = readFromMeeting(d.msg);
  if (!m) return;
  if (m.type === 'open') {
    if ((m.audio && !(await granted('microphone'))) || (m.video && !(await granted('camera')))) {
      return toPage({ type: 'fail', id: m.id, reason: 'NotAllowedError' });
    }
    ids.add(m.id);
  } else if (m.type === 'close') ids.delete(m.id);
  connect().postMessage(m);
});

// The page is going away: close its links.
addEventListener('pagehide', () => {
  for (const id of ids) port?.postMessage({ type: 'close', id });
  ids.clear();
});
