// Small helpers for the factory sound recipes. Everything renders mono at 48 kHz.
export const SR = 48000;

export function offline(seconds: number) {
  return new OfflineAudioContext({ numberOfChannels: 1, length: Math.ceil(seconds * SR), sampleRate: SR });
}

/** Seeded random numbers (mulberry32), so every build renders the same sounds. */
export function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export function bufferFrom(data: Float32Array): AudioBuffer {
  const b = new AudioBuffer({ length: data.length, sampleRate: SR, numberOfChannels: 1 });
  b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
  return b;
}

export function noiseBuffer(seconds: number, seed = 1): AudioBuffer {
  const r = rng(seed);
  const d = new Float32Array(Math.ceil(seconds * SR));
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  return bufferFrom(d);
}

export function osc(ctx: BaseAudioContext, type: OscillatorType, freq: number, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  return o;
}

export function gain(ctx: BaseAudioContext, value = 1, to?: AudioNode) {
  const g = ctx.createGain();
  g.gain.value = value;
  if (to) g.connect(to);
  return g;
}

export function filter(ctx: BaseAudioContext, type: BiquadFilterType, freq: number, q = 0.7, to?: AudioNode) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  if (to) f.connect(to);
  return f;
}

/** Plays a buffer once at `when` into `to`. */
export function play(ctx: BaseAudioContext, buffer: AudioBuffer, when: number, to: AudioNode) {
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.connect(to);
  s.start(when);
  return s;
}

/** A percussive envelope: linear attack to `peak`, exponential decay to silence. */
export function hit(param: AudioParam, t: number, peak: number, attack: number, decay: number) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  param.setValueAtTime(0, t + attack + decay + 0.001);
}

/** A soft-clip curve for WaveShaperNode. */
export function softClip(drive: number, n = 2048) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(drive * x) / Math.tanh(drive);
  }
  return c;
}

/** Scales a buffer so its peak sits at `db` dBFS. */
export function normalise(b: AudioBuffer, db = -3): AudioBuffer {
  const d = b.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]!));
  if (peak > 0) {
    const k = Math.pow(10, db / 20) / peak;
    for (let i = 0; i < d.length; i++) d[i] = d[i]! * k;
  }
  return b;
}

/** Folds everything after `seconds` back onto the start, so a loop's tails carry over seamlessly. */
export function foldLoop(b: AudioBuffer, seconds: number): AudioBuffer {
  const len = Math.round(seconds * SR);
  const src = b.getChannelData(0);
  const out = new Float32Array(len);
  for (let i = 0; i < src.length; i++) out[i % len] = out[i % len]! + src[i]!;
  return bufferFrom(out);
}

/** Fades the last `seconds` of a buffer to silence (for one-shots that end mid-tail). */
export function fadeTail(b: AudioBuffer, seconds: number): AudioBuffer {
  const d = b.getChannelData(0);
  const n = Math.min(d.length, Math.round(seconds * SR));
  for (let i = 0; i < n; i++) d[d.length - n + i] = d[d.length - n + i]! * (1 - i / n);
  return b;
}
