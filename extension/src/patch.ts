// Runs in the meeting page's own world at document_start (Meet, Teams, Zoom, Slack in the browser).
// Adds Cue Mic and Cue Camera to the device list and, when the page asks for one, hands it a stream
// fed by the console tab over a WebRTC link on this computer (docs/build/extension.md, bridge A).
// The tracks the page gets stay the same if the console reloads; only the link behind them is
// rebuilt. If anything is missing, the page gets the real device, as if the extension weren't here.
import { CUE_CAMERA, CUE_MIC, lowLatencyAnswer, wantedDevice, type FromMeeting, type ToMeeting } from '../../src/bridge/protocol';
import { MEETING_TAG } from './shared';

type Dev = typeof CUE_MIC | typeof CUE_CAMERA;

type Frame = VideoFrame | AudioData;
interface TrackGenerator extends MediaStreamTrack {
  writable: WritableStream<Frame>;
}
type GeneratorCtor = new (o: { kind: 'audio' | 'video' }) => TrackGenerator;
type ProcessorCtor = new (o: { track: MediaStreamTrack; maxBufferSize?: number }) => { readable: ReadableStream<Frame> };

(() => {
  const proto = globalThis.MediaDevices?.prototype;
  if (!proto?.getUserMedia || !proto.enumerateDevices || !globalThis.RTCPeerConnection) return;
  const MARK = Symbol.for('cue.patched');
  if ((proto as unknown as Record<symbol, boolean>)[MARK]) return;
  (proto as unknown as Record<symbol, boolean>)[MARK] = true;

  // Taken before the page's own scripts run, so a page that wraps these later doesn't affect us.
  const realGum = proto.getUserMedia;
  const realEnum = proto.enumerateDevices;
  const PC = RTCPeerConnection;
  const Stream = MediaStream;
  const Ctx = globalThis.AudioContext;
  const Generator = (globalThis as unknown as { MediaStreamTrackGenerator?: GeneratorCtor }).MediaStreamTrackGenerator;
  const Processor = (globalThis as unknown as { MediaStreamTrackProcessor?: ProcessorCtor }).MediaStreamTrackProcessor;
  const post = window.postMessage.bind(window);
  const query = navigator.permissions?.query.bind(navigator.permissions);

  const RETRY_MS = 1500;
  const GATHER_MS = 2000;
  const OFFER_MS = 12_000;
  /** A link that stops carrying media for this long is rebuilt. */
  const STALL_MS = 2000;

  let warned = false;
  const warnOnce = (why: string) => {
    if (warned) return;
    warned = true;
    console.info(`Cue: using the real device instead (${why}).`);
  };

  const send = (msg: FromMeeting) => post({ [MEETING_TAG]: 'main', msg }, '*');

  /* ---------- Permissions: the browser still decides ---------- */

  const allowed = { microphone: false, camera: false };
  async function watchPermission(name: 'microphone' | 'camera') {
    try {
      const p = await query!({ name: name as PermissionName });
      allowed[name] = p.state === 'granted';
      p.addEventListener('change', () => {
        allowed[name] = p.state === 'granted';
        changed();
      });
    } catch {
      /* no Permissions API: devices show once labels do */
    }
  }
  if (navigator.permissions) {
    void watchPermission('microphone');
    void watchPermission('camera');
  }

  /** If the page hasn't been allowed the mic or camera yet, the browser asks, as it would for a real device. */
  async function ask(md: MediaDevices, audio: boolean, video: boolean) {
    const need = { audio: audio && !allowed.microphone, video: video && !allowed.camera };
    if (!need.audio && !need.video) return;
    const s = await realGum.call(md, need);
    for (const t of s.getTracks()) t.stop();
    if (need.audio) allowed.microphone = true;
    if (need.video) allowed.camera = true;
  }

  /* ---------- The device list ---------- */

  function info(dev: Dev): MediaDeviceInfo {
    const InfoProto = (globalThis as unknown as { InputDeviceInfo?: { prototype: object } }).InputDeviceInfo?.prototype ?? MediaDeviceInfo.prototype;
    const plain = { deviceId: dev.deviceId, groupId: dev.groupId, kind: dev.kind, label: dev.label };
    const o = Object.create(InfoProto) as Record<string, unknown>;
    for (const [k, v] of Object.entries(plain)) Object.defineProperty(o, k, { value: v, enumerable: true });
    Object.defineProperty(o, 'toJSON', { value: () => ({ ...plain }) });
    Object.defineProperty(o, 'getCapabilities', { value: () => ({ deviceId: dev.deviceId, groupId: dev.groupId }) });
    return o as unknown as MediaDeviceInfo;
  }

  proto.enumerateDevices = async function (this: MediaDevices) {
    const list = await realEnum.call(this);
    const shown = (kind: MediaDeviceKind, p: 'microphone' | 'camera') => allowed[p] || list.some((d) => d.kind === kind && d.label);
    const extra: MediaDeviceInfo[] = [];
    if (shown('audioinput', 'microphone')) extra.push(info(CUE_MIC));
    if (shown('videoinput', 'camera')) extra.push(info(CUE_CAMERA));
    return [...list, ...extra];
  };

  /** Pickers refresh when the console comes or goes, or when a permission changes. */
  function changed() {
    navigator.mediaDevices?.dispatchEvent(new Event('devicechange'));
  }

  /* ---------- Links to the console ---------- */

  let ctx: AudioContext | null = null;
  function audio(): AudioContext {
    ctx ??= new Ctx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  }

  function generator(kind: 'audio' | 'video'): TrackGenerator | null {
    if (!Generator || !Processor) return null;
    try {
      return new Generator({ kind });
    } catch {
      return null;
    }
  }

  /** A track the page keeps, fed frame by frame from whichever remote track is current. */
  class Pipe {
    readonly track: TrackGenerator;
    private writer: WritableStreamDefaultWriter<Frame>;
    private reader: ReadableStreamDefaultReader<Frame> | null = null;

    constructor(gen: TrackGenerator) {
      this.track = gen;
      this.writer = gen.writable.getWriter();
    }

    feed(remote: MediaStreamTrack) {
      this.unfeed();
      const reader = new Processor!({ track: remote, maxBufferSize: 2 }).readable.getReader();
      this.reader = reader;
      void (async () => {
        for (;;) {
          let r: ReadableStreamReadResult<Frame>;
          try {
            r = await reader.read();
          } catch {
            return;
          }
          if (r.done) return;
          if (this.reader !== reader) return r.value.close();
          try {
            await this.writer.write(r.value);
          } catch {
            r.value.close();
            return;
          }
        }
      })();
    }

    unfeed() {
      void this.reader?.cancel().catch(() => undefined);
      this.reader = null;
    }

    close() {
      this.unfeed();
      void this.writer.close().catch(() => undefined);
      this.track.stop();
    }
  }

  const waiting = new Map<string, (m: ToMeeting) => void>();

  /** One page request for Cue devices. Its output tracks outlive the WebRTC link behind them. */
  class Link {
    id = '';
    pc: RTCPeerConnection | null = null;
    users = 0;
    closed = false;
    stallTimer: ReturnType<typeof setTimeout> | undefined;
    retryTimer: ReturnType<typeof setTimeout> | undefined;
    // Each kind: remote track → a generator track the page keeps. Without generators, audio goes
    // through Web Audio instead and video is the remote track itself (no recovery on reload).
    audioPipe: Pipe | null = null;
    videoPipe: Pipe | null = null;
    dest: MediaStreamAudioDestinationNode | null = null;
    source: MediaStreamAudioSourceNode | null = null;
    videoTrack: MediaStreamTrack | null = null;
    /** Chrome only hands out remote WebRTC audio while a media element plays it (muted is enough). */
    sink: HTMLAudioElement | null = null;
    /** Resolves true once media flows, or false if the first try fails (the page then gets the real device). */
    ready: Promise<boolean>;
    private settle!: (ok: boolean) => void;
    private everConnected = false;

    constructor(
      readonly wantAudio: boolean,
      readonly wantVideo: boolean,
    ) {
      this.ready = new Promise((r) => (this.settle = r));
      if (wantAudio) {
        const g = generator('audio');
        if (g) this.audioPipe = new Pipe(g);
        else this.dest = audio().createMediaStreamDestination();
      }
      if (wantVideo) {
        const g = generator('video');
        if (g) this.videoPipe = new Pipe(g);
      }
    }

    tracks(): MediaStreamTrack[] {
      const out: MediaStreamTrack[] = [];
      const a = this.audioPipe?.track ?? this.dest?.stream.getAudioTracks()[0];
      if (a) out.push(a);
      const v = this.videoPipe?.track ?? this.videoTrack;
      if (v) out.push(v);
      return out;
    }

    async open() {
      if (this.closed) return;
      this.teardown();
      const id = crypto.randomUUID();
      this.id = id;
      const reply = await new Promise<ToMeeting | null>((resolve) => {
        const timer = setTimeout(() => {
          waiting.delete(id);
          resolve(null);
        }, OFFER_MS);
        waiting.set(id, (m) => {
          clearTimeout(timer);
          waiting.delete(id);
          resolve(m);
        });
        send({ type: 'open', id, audio: this.wantAudio, video: this.wantVideo });
      });
      if (this.closed || this.id !== id) return;
      if (!reply || reply.type !== 'offer') return this.everConnected ? this.retry() : this.settle(false);
      const pc = new PC({ iceServers: [] });
      this.pc = pc;
      pc.addEventListener('track', (e) => this.attach(e.track, e.receiver, pc));
      pc.addEventListener('connectionstatechange', () => {
        if (this.pc !== pc) return;
        const s = pc.connectionState;
        if (s === 'connected') {
          clearTimeout(this.stallTimer);
          this.everConnected = true;
          this.settle(true);
        } else if (s === 'failed' || s === 'closed') this.retry();
        else if (s === 'disconnected') {
          clearTimeout(this.stallTimer);
          this.stallTimer = setTimeout(() => pc.connectionState !== 'connected' && this.retry(), STALL_MS);
        }
      });
      try {
        await pc.setRemoteDescription({ type: 'offer', sdp: reply.sdp });
        const answer = await pc.createAnswer();
        await pc.setLocalDescription({ type: 'answer', sdp: lowLatencyAnswer(answer.sdp ?? '') });
        await gathered(pc);
        if (this.pc !== pc) return;
        send({ type: 'answer', id, sdp: pc.localDescription?.sdp ?? '' });
      } catch {
        this.retry();
      }
    }

    attach(track: MediaStreamTrack, receiver: RTCRtpReceiver, pc: RTCPeerConnection) {
      // As little buffering as the network allows; this link never leaves the computer.
      try {
        (receiver as RTCRtpReceiver & { jitterBufferTarget?: number }).jitterBufferTarget = 0;
      } catch {
        /* older browsers */
      }
      receiver.transport?.addEventListener('statechange', () => {
        const s = receiver.transport?.state;
        if (this.pc === pc && (s === 'closed' || s === 'failed')) this.retry();
      });
      if (track.kind === 'audio') {
        this.sink ??= new Audio();
        this.sink.muted = true;
        this.sink.srcObject = new Stream([track]);
        void this.sink.play().catch(() => undefined);
        if (this.audioPipe) this.audioPipe.feed(track);
        else if (this.dest) {
          this.source?.disconnect();
          this.source = audio().createMediaStreamSource(new Stream([track]));
          this.source.connect(this.dest);
        }
      } else if (track.kind === 'video') {
        if (this.videoPipe) this.videoPipe.feed(track);
        else this.videoTrack = track;
      }
    }

    teardown() {
      clearTimeout(this.stallTimer);
      clearTimeout(this.retryTimer);
      if (this.id) {
        waiting.delete(this.id);
        if (this.pc) send({ type: 'close', id: this.id });
      }
      this.audioPipe?.unfeed();
      this.videoPipe?.unfeed();
      this.source?.disconnect();
      this.source = null;
      this.pc?.close();
      this.pc = null;
    }

    retry() {
      if (this.closed || this.retryTimer) return;
      this.teardown();
      this.retryTimer = setTimeout(() => {
        this.retryTimer = undefined;
        void this.open();
      }, RETRY_MS);
    }

    drop(id: string) {
      if (id === this.id) this.retry();
    }

    close() {
      if (this.closed) return;
      this.closed = true;
      this.teardown();
      links.delete(this);
      if (this.sink) this.sink.srcObject = null;
      this.audioPipe?.close();
      this.videoPipe?.close();
    }

    /** The page stopped one of our tracks (or a clone). When none are left, the link closes. */
    release() {
      this.users--;
      if (this.users <= 0) this.close();
    }
  }

  const links = new Set<Link>();

  function gathered(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const t = setTimeout(resolve, GATHER_MS);
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(t);
          resolve();
        }
      });
    });
  }

  /** Makes a track read like the device the page picked. */
  function dress(track: MediaStreamTrack, dev: Dev, link: Link) {
    link.users++;
    const t = track as MediaStreamTrack & Record<string, unknown>;
    const settings = track.getSettings.bind(track);
    const caps = track.getCapabilities?.bind(track);
    const clone = track.clone.bind(track);
    const stop = track.stop.bind(track);
    const extra: MediaTrackSettings =
      dev.kind === 'videoinput' ? { width: 1280, height: 720, frameRate: 30, aspectRatio: 16 / 9 } : { channelCount: 1, sampleRate: 48000, echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    Object.defineProperty(t, 'label', { get: () => dev.label, configurable: true });
    t.getSettings = () => ({ ...extra, ...settings(), deviceId: dev.deviceId, groupId: dev.groupId });
    t.getCapabilities = () => ({ ...(caps?.() ?? {}), deviceId: dev.deviceId, groupId: dev.groupId });
    t.getConstraints = () => ({ deviceId: { exact: dev.deviceId } });
    // The console decides size, rate and processing.
    t.applyConstraints = async () => undefined;
    let stopped = false;
    t.stop = () => {
      stop();
      if (stopped) return;
      stopped = true;
      link.release();
    };
    t.clone = () => {
      const c = clone();
      dress(c, dev, link);
      return c;
    };
  }

  /** Same constraints, but the Cue device is swapped for the default real one. */
  function withoutCue(c: MediaStreamConstraints): MediaStreamConstraints {
    const strip = (k: boolean | MediaTrackConstraints | undefined, dev: Dev) => {
      if (wantedDevice(k) !== dev.deviceId || typeof k !== 'object') return k;
      const { deviceId: _drop, ...rest } = k;
      return Object.keys(rest).length ? rest : true;
    };
    return { ...c, audio: strip(c.audio, CUE_MIC), video: strip(c.video, CUE_CAMERA) };
  }

  proto.getUserMedia = async function (this: MediaDevices, constraints?: MediaStreamConstraints): Promise<MediaStream> {
    const c = constraints ?? {};
    const a = wantedDevice(c.audio) === CUE_MIC.deviceId;
    const v = wantedDevice(c.video) === CUE_CAMERA.deviceId;
    if (!a && !v) return realGum.call(this, constraints);
    await ask(this, a, v);
    const link = new Link(a, v);
    links.add(link);
    void link.open();
    const ok = await Promise.race([link.ready, new Promise<boolean>((r) => setTimeout(() => r(false), OFFER_MS + GATHER_MS))]);
    if (!ok) {
      link.close();
      warnOnce('the console didn’t answer');
      return realGum.call(this, withoutCue(c));
    }
    const out = new Stream();
    for (const t of link.tracks()) {
      dress(t, t.kind === 'audio' ? CUE_MIC : CUE_CAMERA, link);
      out.addTrack(t);
    }
    // The other kind, from a real device, if the page asked for one.
    const rest = { audio: a ? false : c.audio, video: v ? false : c.video };
    if (rest.audio || rest.video) {
      try {
        const real = await realGum.call(this, rest);
        for (const t of real.getTracks()) out.addTrack(t);
      } catch (e) {
        for (const t of out.getTracks()) t.stop();
        throw e;
      }
    }
    return out;
  };

  /* ---------- Messages from the extension ---------- */

  addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window) return;
    const d = e.data as Record<string, unknown> | null;
    if (!d || d[MEETING_TAG] !== 'ext') return;
    const m = d.msg as ToMeeting;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'console') return changed();
    if (m.type === 'drop') {
      for (const l of links) l.drop(m.id);
      return;
    }
    if ((m.type === 'offer' || m.type === 'fail') && typeof m.id === 'string') waiting.get(m.id)?.(m);
  });
})();
