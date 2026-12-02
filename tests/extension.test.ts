// M6: the call extension's protocol checks, SDP tweaks and manifest.
import { describe, expect, it } from 'vitest';
import { MEETING_SITES, SHORTCUTS, manifest } from '../extension/manifest';
import { COMMANDS, CUE_CAMERA, CUE_MIC, lowLatencyAnswer, readFromMeeting, readToConsole, tuneSdp, wantedDevice } from '../src/bridge/protocol';

const SDP = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'a=rtpmap:111 opus/48000/2', 'a=fmtp:111 minptime=10;useinbandfec=1', 'm=video 9 UDP/TLS/RTP/SAVPF 96', 'a=rtpmap:96 VP8/90000', ''].join('\r\n');

describe('picking a Cue device', () => {
  it('reads the device id however the page writes it', () => {
    expect(wantedDevice({ deviceId: { exact: 'cue-mic' } })).toBe('cue-mic');
    expect(wantedDevice({ deviceId: { ideal: 'cue-camera' } })).toBe('cue-camera');
    expect(wantedDevice({ deviceId: 'cue-camera' })).toBe('cue-camera');
    expect(wantedDevice({ deviceId: ['cue-mic', 'other'] })).toBe('cue-mic');
    expect(wantedDevice({ deviceId: { exact: ['cue-mic'] } })).toBe('cue-mic');
    expect(wantedDevice(true)).toBeNull();
    expect(wantedDevice(undefined)).toBeNull();
    expect(wantedDevice({ width: 1280 })).toBeNull();
  });
  it('names the two devices as the spec does', () => {
    expect(CUE_MIC).toMatchObject({ deviceId: 'cue-mic', label: 'Cue Mic', kind: 'audioinput', groupId: 'cue' });
    expect(CUE_CAMERA).toMatchObject({ deviceId: 'cue-camera', label: 'Cue Camera', kind: 'videoinput', groupId: 'cue' });
  });
});

describe('messages', () => {
  it('lets through only well-formed requests from a meeting page', () => {
    expect(readFromMeeting({ type: 'open', id: 'a1-b2', audio: true, video: 1 })).toEqual({ type: 'open', id: 'a1-b2', audio: true, video: false });
    expect(readFromMeeting({ type: 'answer', id: 'a1', sdp: SDP })).toMatchObject({ type: 'answer' });
    expect(readFromMeeting({ type: 'answer', id: 'a1', sdp: 'nope' })).toBeNull();
    expect(readFromMeeting({ type: 'open', id: 'Has Spaces' })).toBeNull();
    expect(readFromMeeting({ type: 'command', name: 'stop' })).toBeNull();
    expect(readFromMeeting('open')).toBeNull();
  });
  it('lets the console act only on known commands and Pill actions', () => {
    expect(readToConsole({ type: 'command', name: 'pad-1' })).toEqual({ type: 'command', name: 'pad-1' });
    expect(readToConsole({ type: 'command', name: 'format-disk' })).toBeNull();
    expect(readToConsole({ type: 'action', name: 'pillPadDown', arg: 2 })).toEqual({ type: 'action', name: 'pillPadDown', arg: 2 });
    expect(readToConsole({ type: 'action', name: 'setLive', arg: true })).toEqual({ type: 'action', name: 'setLive', arg: true });
    expect(readToConsole({ type: 'action', name: 'removeSound', arg: 1 })).toBeNull();
    expect(readToConsole({ type: 'action', name: 'pillPadDown', arg: 'x' })).toBeNull();
    expect(readToConsole({ type: 'watch', on: 'yes' })).toEqual({ type: 'watch', on: false });
  });
});

describe('SDP', () => {
  it('asks the console for a steady, high-bitrate voice', () => {
    const t = tuneSdp(SDP);
    expect(t).toContain('a=fmtp:111 minptime=10;useinbandfec=1;maxaveragebitrate=128000;stereo=0;usedtx=0');
    expect(tuneSdp(t)).toBe(t);
  });
  it('asks for 10 ms packets on the audio section only', () => {
    const a = lowLatencyAnswer(SDP);
    const [audio, video] = a.split(/(?=^m=video)/m);
    expect(audio).toMatch(/a=ptime:10\r\n$/);
    expect(video).not.toContain('ptime');
    expect(lowLatencyAnswer(a)).toBe(a);
  });
});

describe('manifest', () => {
  const m = manifest({ name: 'Cue', version: '0.6.0', consoleUrl: 'https://tanzir71.github.io/cue/app/' });
  it('asks for the meeting sites and nothing else', () => {
    expect(m.manifest_version).toBe(3);
    expect(m.host_permissions).toEqual(MEETING_SITES);
    expect(JSON.stringify(m)).not.toContain('<all_urls>');
    expect(m).not.toHaveProperty('permissions');
    expect(MEETING_SITES).toEqual(['https://meet.google.com/*', 'https://teams.microsoft.com/*', 'https://teams.live.com/*', 'https://app.zoom.us/*', 'https://*.zoom.us/wc/*', 'https://app.slack.com/*']);
  });
  it('patches meeting pages at document_start in their own world, and talks to the console only on /app/', () => {
    const [patch, relay, console] = m.content_scripts;
    expect(patch).toMatchObject({ world: 'MAIN', run_at: 'document_start', all_frames: true, js: ['patch.js'] });
    expect(relay).toMatchObject({ run_at: 'document_start', js: ['relay.js'] });
    expect(relay).not.toHaveProperty('world');
    expect(console).toMatchObject({ matches: ['https://tanzir71.github.io/cue/app/*'], exclude_matches: ['https://tanzir71.github.io/cue/app/obs/*'] });
  });
  it('has the ten global shortcuts, with suggested keys on the four pads only', () => {
    const ids = Object.keys(m.commands);
    expect(ids).toEqual([...COMMANDS]);
    expect(ids.filter((id) => 'suggested_key' in m.commands[id]!)).toEqual(['pad-1', 'pad-2', 'pad-3', 'pad-4']);
    expect(Object.values(m.commands).every((c) => c.global)).toBe(true);
    expect(SHORTCUTS['pad-1']![0]).toBe('Ctrl+Shift+1');
  });
  it('uses the single-purpose statement as its description', () => {
    expect(m.description).toBe('Adds Cue Camera and Cue Mic to browser meeting apps so you can use the Cue console in calls.');
  });
});
