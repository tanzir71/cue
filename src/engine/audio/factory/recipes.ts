// Factory sound recipes (audio-engine.md, section 5). One function per sound. They are deliberately
// simple; anyone can load their own sound onto a pad instead.
import { bufferFrom, filter, foldLoop, gain, hit, midi, noiseBuffer, offline, osc, play, rng, softClip, SR } from './tools';

/* ---------- Intro and Outro: an arpeggiated Cmaj9 ---------- */

const CMAJ9 = [48, 52, 55, 59, 62]; // C3 E3 G3 B3 D4

function arpNote(ctx: BaseAudioContext, t: number, n: number, to: AudioNode, level = 0.16) {
  const g = gain(ctx, 0, to);
  hit(g.gain, t, level, 0.005, 0.55);
  const f = midi(n);
  const saw = osc(ctx, 'sawtooth', f, 8);
  const sq = osc(ctx, 'square', f, -8);
  const sqLevel = gain(ctx, 0.45, g);
  saw.connect(g);
  sq.connect(sqLevel);
  for (const o of [saw, sq]) {
    o.start(t);
    o.stop(t + 0.6);
  }
}

function kick(ctx: BaseAudioContext, t: number, to: AudioNode, level = 0.9) {
  const o = osc(ctx, 'sine', 110);
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  const g = gain(ctx, 0, to);
  hit(g.gain, t, level, 0.003, 0.35);
  o.connect(g);
  o.start(t);
  o.stop(t + 0.4);
}

export async function intro() {
  const ctx = offline(3);
  const master = gain(ctx, 1, ctx.destination);
  master.gain.setValueAtTime(1, 2.5);
  master.gain.linearRampToValueAtTime(0, 3);
  const lp = filter(ctx, 'lowpass', 400, 6, master);
  lp.frequency.setValueAtTime(400, 0);
  lp.frequency.exponentialRampToValueAtTime(4000, 2.4);
  for (let i = 0; i < 16; i++) arpNote(ctx, i * 0.14, CMAJ9[i % 5]! + 12 * Math.floor(i / 5), lp);
  kick(ctx, 0, master);
  return ctx.startRendering();
}

export async function outro() {
  const ctx = offline(3);
  const master = gain(ctx, 1, ctx.destination);
  master.gain.setValueAtTime(1, 0.4);
  master.gain.linearRampToValueAtTime(0, 3);
  const lp = filter(ctx, 'lowpass', 4000, 6, master);
  lp.frequency.setValueAtTime(4000, 0);
  lp.frequency.exponentialRampToValueAtTime(300, 2.8);
  for (let i = 0; i < 16; i++) {
    const j = 15 - i;
    arpNote(ctx, i * 0.15, CMAJ9[j % 5]! + 12 * Math.floor(j / 5), lp);
  }
  return ctx.startRendering();
}

/* ---------- Ad break: a two-tone chime ---------- */

export async function adBreak() {
  const ctx = offline(1.6);
  const tone = (t: number, n: number) => {
    const f = midi(n);
    [1, 0.4, 0.2].forEach((amp, i) => {
      const o = osc(ctx, 'sine', f * (i + 1));
      const g = gain(ctx, 0, ctx.destination);
      hit(g.gain, t, amp * 0.3, 0.004, 1 / (1 + i * 0.5));
      o.connect(g);
      o.start(t);
      o.stop(t + 1.1);
    });
  };
  tone(0, 76); // E5
  tone(0.45, 72); // C5
  return ctx.startRendering();
}

/* ---------- Stinger: a brassy hit and a splash ---------- */

export async function stinger() {
  const ctx = offline(0.8);
  const lp = filter(ctx, 'lowpass', 300, 2);
  const env = gain(ctx, 0, ctx.destination);
  lp.connect(env);
  lp.frequency.setValueAtTime(300, 0);
  lp.frequency.exponentialRampToValueAtTime(5000, 0.02);
  lp.frequency.exponentialRampToValueAtTime(700, 0.6);
  env.gain.setValueAtTime(0, 0);
  env.gain.linearRampToValueAtTime(0.25, 0.005);
  env.gain.linearRampToValueAtTime(0.15, 0.15);
  env.gain.exponentialRampToValueAtTime(0.0001, 0.78);
  for (const n of [48, 55, 60, 64, 67]) {
    for (const d of [-10, 10]) {
      const o = osc(ctx, 'sawtooth', midi(n), d);
      o.connect(lp);
      o.start(0);
      o.stop(0.8);
    }
  }
  const splash = gain(ctx, 0, ctx.destination);
  hit(splash.gain, 0, 0.3, 0.002, 0.5);
  play(ctx, noiseBuffer(0.8, 11), 0, filter(ctx, 'highpass', 5000, 0.7, splash));
  return ctx.startRendering();
}

/* ---------- Applause: about 400 claps ---------- */

export async function applause() {
  const dur = 3;
  const r = rng(7);
  const env = (t: number) => (t < 0.9 ? t / 0.9 : t < 1.8 ? 1 : Math.max(0, 1 - (t - 1.8) / 1.2));
  const d = new Float32Array(dur * SR);
  const tail = Math.round(0.02 * SR);
  const tau = 0.004 * SR;
  let claps = 0;
  while (claps < 400) {
    const t = r() * (dur - 0.03);
    if (r() > env(t)) continue;
    claps++;
    const start = Math.round(t * SR);
    const level = (0.3 + 0.7 * r()) * env(t);
    for (let j = 0; j < tail; j++) d[start + j] = d[start + j]! + (r() * 2 - 1) * level * Math.exp(-j / tau) * Math.min(1, j / 24);
  }
  const ctx = offline(dur);
  const lp = filter(ctx, 'lowpass', 2500, 0.7, ctx.destination);
  play(ctx, bufferFrom(d), 0, filter(ctx, 'highpass', 1200, 0.7, lp));
  return ctx.startRendering();
}

/* ---------- Rimshot: ba-dum-tss ---------- */

export async function rimshot() {
  const ctx = offline(1.4);
  const tom = (t: number) => {
    const o = osc(ctx, 'sine', 180);
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.2);
    const g = gain(ctx, 0, ctx.destination);
    hit(g.gain, t, 0.8, 0.002, 0.22);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.25);
  };
  tom(0);
  tom(0.18);
  const cym = gain(ctx, 0, ctx.destination);
  hit(cym.gain, 0.42, 0.45, 0.002, 0.9);
  play(ctx, noiseBuffer(1, 3), 0.42, filter(ctx, 'highpass', 6000, 0.7, cym));
  return ctx.startRendering();
}

/* ---------- Airhorn: three blasts ---------- */

export async function airhorn() {
  const ctx = offline(1.9);
  const blasts = gain(ctx, 0, ctx.destination);
  for (const [a, b] of [
    [0, 0.35],
    [0.45, 0.8],
    [0.92, 1.82],
  ] as const) {
    blasts.gain.setValueAtTime(0, a);
    blasts.gain.linearRampToValueAtTime(1, a + 0.015);
    blasts.gain.setValueAtTime(1, b - 0.03);
    blasts.gain.linearRampToValueAtTime(0, b);
  }
  const bp = filter(ctx, 'bandpass', 1200, 0.8, blasts);
  const shaper = ctx.createWaveShaper();
  shaper.curve = softClip(2.5);
  shaper.connect(bp);
  const pre = gain(ctx, 0.3, shaper);
  for (const f of [466.16, 554.37, 698.46]) {
    for (const d of [-6, 6]) {
      const o = osc(ctx, 'sawtooth', f, d);
      o.connect(pre);
      o.start(0);
      o.stop(1.9);
    }
  }
  return ctx.startRendering();
}

/* ---------- Crickets ---------- */

export async function crickets() {
  const dur = 3;
  const d = new Float32Array(dur * SR);
  const chirp = Math.round(0.022 * SR);
  const cricket = (f: number, amp: number, offset: number) => {
    for (let g = offset; g < dur - 0.15; g += 0.8) {
      for (let k = 0; k < 3; k++) {
        const start = Math.round((g + k / 30) * SR);
        for (let j = 0; j < chirp; j++) {
          const w = Math.sin((Math.PI * j) / chirp);
          d[start + j] = d[start + j]! + Math.sin((2 * Math.PI * f * (start + j)) / SR) * w * w * amp;
        }
      }
    }
  };
  cricket(4500, 1, 0.05);
  cricket(4280, 0.45, 0.38);
  return bufferFrom(d);
}

/* ---------- Ta-da ---------- */

function brass(ctx: BaseAudioContext, t: number, dur: number, notes: number[], level: number) {
  const env = gain(ctx, 0, ctx.destination);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(level, t + 0.008);
  env.gain.linearRampToValueAtTime(level * 0.8, t + 0.12);
  env.gain.setValueAtTime(level * 0.8, t + dur);
  env.gain.linearRampToValueAtTime(0, t + dur + 0.25);
  const lp = filter(ctx, 'lowpass', 500, 1.5, env);
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.exponentialRampToValueAtTime(3500, t + 0.03);
  lp.frequency.exponentialRampToValueAtTime(1800, t + 0.3);
  for (const n of notes) {
    for (const d of [-7, 7]) {
      const o = osc(ctx, 'sawtooth', midi(n), d);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
  }
}

export async function taDa() {
  const ctx = offline(1.8);
  brass(ctx, 0, 0.15, [60, 64, 67], 0.12);
  brass(ctx, 0.24, 1.2, [60, 64, 67, 72], 0.1);
  return ctx.startRendering();
}

/* ---------- Womp womp ---------- */

export async function wompWomp() {
  const ctx = offline(2.8);
  const note = (t: number, dur: number, n: number, vibrato: boolean) => {
    const env = gain(ctx, 0, ctx.destination);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.35, t + 0.02);
    env.gain.setValueAtTime(0.35, t + dur - 0.06);
    env.gain.linearRampToValueAtTime(0, t + dur);
    const lp = filter(ctx, 'lowpass', 250, 5, env);
    lp.frequency.setValueAtTime(250, t);
    lp.frequency.exponentialRampToValueAtTime(1400, t + 0.12);
    lp.frequency.exponentialRampToValueAtTime(350, t + dur);
    const a = osc(ctx, 'sawtooth', midi(n));
    const b = osc(ctx, 'sawtooth', midi(n - 12));
    const bl = gain(ctx, 0.5, lp);
    a.connect(lp);
    b.connect(bl);
    if (vibrato) {
      const lfo = osc(ctx, 'sine', 5.5);
      const depth = gain(ctx, 0);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(18, t + 0.3);
      lfo.connect(depth);
      depth.connect(a.detune);
      depth.connect(b.detune);
      lfo.start(t);
      lfo.stop(t + dur);
    }
    for (const o of [a, b]) {
      o.start(t);
      o.stop(t + dur);
    }
  };
  note(0, 0.42, 62, false); // D4
  note(0.45, 0.42, 61, false); // C#4
  note(0.9, 0.42, 60, false); // C4
  note(1.35, 1.3, 59, true); // B3
  return ctx.startRendering();
}

/* ---------- Drum roll: a 2 s loop of snare hits ---------- */

export async function drumRoll() {
  const n = 2 * SR;
  const d = new Float32Array(n);
  const r = rng(5);
  const hits = 36;
  const len = Math.round(0.12 * SR);
  for (let h = 0; h < hits; h++) {
    const start = Math.round((h * n) / hits);
    const level = 0.75 + 0.25 * r();
    for (let j = 0; j < len; j++) {
      const noise = (r() * 2 - 1) * Math.exp(-j / (0.02 * SR)) * 0.6;
      const body = Math.sin((2 * Math.PI * 200 * j) / SR) * Math.exp(-j / (0.015 * SR)) * 0.5;
      const i = (start + j) % n;
      d[i] = d[i]! + level * (noise + body);
    }
  }
  return bufferFrom(d);
}

/* ---------- Record scratch ---------- */

export async function recordScratch() {
  const ctx = offline(0.6);
  const env = gain(ctx, 0, ctx.destination);
  hit(env.gain, 0, 0.6, 0.01, 0.58);
  const bp = filter(ctx, 'bandpass', 800, 1.2, env);
  bp.frequency.setValueCurveAtTime(new Float32Array([800, 2500, 1000, 3000, 700, 1800, 500]), 0, 0.55);
  const saw = osc(ctx, 'sawtooth', 220);
  saw.frequency.setValueCurveAtTime(new Float32Array([220, 900, 300, 1100, 180, 600, 120]), 0, 0.55);
  saw.connect(bp);
  saw.start(0);
  saw.stop(0.6);
  play(ctx, noiseBuffer(0.6, 9), 0, gain(ctx, 0.5, bp));
  return ctx.startRendering();
}

/* ---------- Lo-fi bed: 12 s at 80 BPM ---------- */

function snare(ctx: BaseAudioContext, t: number, to: AudioNode, level: number, noise: AudioBuffer) {
  const g = gain(ctx, 0, to);
  hit(g.gain, t, level, 0.002, 0.18);
  play(ctx, noise, t, filter(ctx, 'bandpass', 1800, 0.8, g));
  const body = osc(ctx, 'sine', 180);
  const bg = gain(ctx, 0, to);
  hit(bg.gain, t, level * 0.5, 0.002, 0.08);
  body.connect(bg);
  body.start(t);
  body.stop(t + 0.1);
}

function hat(ctx: BaseAudioContext, t: number, to: AudioNode, level: number, noise: AudioBuffer) {
  const g = gain(ctx, 0, to);
  hit(g.gain, t, level, 0.001, 0.05);
  play(ctx, noise, t, filter(ctx, 'highpass', 7000, 0.7, g));
}

export async function lofiBed() {
  const loop = 12;
  const beat = 0.75;
  const ctx = offline(loop + 1.5);
  const lp = filter(ctx, 'lowpass', 3000, 0.7, ctx.destination);
  const drums = gain(ctx, 0.9, lp);
  const noise = noiseBuffer(0.3, 21);
  const chords = [
    [53, 57, 60, 64], // Fmaj7
    [52, 55, 59, 62], // Em7
    [50, 53, 57, 60], // Dm7
    [48, 52, 55, 59], // Cmaj7
  ];
  // Electric piano: sine plus a faint octave, through a shared tremolo (4.5 Hz, whole cycles in 12 s).
  const ep = gain(ctx, 0.75, lp);
  const trem = osc(ctx, 'sine', 4.5);
  const tremDepth = gain(ctx, 0.25);
  trem.connect(tremDepth);
  tremDepth.connect(ep.gain);
  trem.start(0);
  for (let bar = 0; bar < 4; bar++) {
    const t0 = bar * 4 * beat;
    for (const strike of [0, 2.5]) {
      const t = t0 + strike * beat;
      const len = strike === 0 ? 2.5 * beat : 1.5 * beat;
      for (const n of chords[bar]!) {
        const env = gain(ctx, 0, ep);
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(strike === 0 ? 0.09 : 0.06, t + 0.01);
        env.gain.exponentialRampToValueAtTime(0.02, t + len);
        env.gain.linearRampToValueAtTime(0, t + len + 0.2);
        const a = osc(ctx, 'sine', midi(n));
        const b = osc(ctx, 'sine', midi(n) * 2);
        const bl = gain(ctx, 0.15, env);
        a.connect(env);
        b.connect(bl);
        for (const o of [a, b]) {
          o.start(t);
          o.stop(t + len + 0.25);
        }
      }
    }
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * beat;
      if (b === 0 || b === 2) kick(ctx, t, drums, 0.8);
      if (b === 2) kick(ctx, t + 0.5 * beat, drums, 0.45);
      if (b === 1 || b === 3) snare(ctx, t, drums, 0.3, noise);
      hat(ctx, t, drums, 0.1, noise);
      hat(ctx, t + 0.5 * beat + 0.06, drums, 0.06, noise);
    }
  }
  const out = foldLoop(await ctx.startRendering(), loop);
  // Faint vinyl crackle, generated at the loop length so it repeats seamlessly.
  const d = out.getChannelData(0);
  const r = rng(13);
  for (let i = 0; i < d.length; i++) {
    d[i] = d[i]! + (r() * 2 - 1) * 0.003;
    if (r() < 8 / SR) {
      const amp = (0.02 + 0.06 * r()) * (r() < 0.5 ? -1 : 1);
      for (let j = 0; j < 24 && i + j < d.length; j++) d[i + j] = d[i + j]! + amp * Math.exp(-j / 4);
    }
  }
  return out;
}

/* ---------- Tension: an 8 s drone ---------- */

export async function tension() {
  const ctx = offline(8);
  // Every frequency completes whole cycles in 8 s (a multiple of 0.125 Hz), so the loop is seamless.
  const lp = filter(ctx, 'lowpass', 300, 3, ctx.destination);
  const lfo = osc(ctx, 'sine', 0.125);
  const depth = gain(ctx, 200);
  lfo.connect(depth);
  depth.connect(lp.frequency);
  lfo.start(0);
  const sine = osc(ctx, 'sine', 55);
  sine.connect(gain(ctx, 0.35, ctx.destination));
  sine.start(0);
  for (const f of [54.875, 55.125, 110.25]) {
    const o = osc(ctx, 'sawtooth', f);
    o.connect(gain(ctx, 0.12, lp));
    o.start(0);
  }
  for (let t = 0; t < 8; t++) {
    const p = osc(ctx, 'sine', 70);
    p.frequency.setValueAtTime(70, t);
    p.frequency.exponentialRampToValueAtTime(48, t + 0.2);
    const g = gain(ctx, 0, ctx.destination);
    hit(g.gain, t, 0.35, 0.01, 0.5);
    p.connect(g);
    p.start(t);
    p.stop(t + 0.6);
  }
  return ctx.startRendering();
}

/* ---------- Hold music: 8 s at 120 BPM ---------- */

export async function holdMusic() {
  const loop = 8;
  const ctx = offline(loop + 1.5);
  const chords = [
    [48, 52, 55],
    [53, 57, 60],
    [55, 59, 62],
    [48, 52, 55],
  ];
  const melody = [
    [76, 79, 84, 79],
    [81, 84, 77, 81],
    [79, 83, 86, 83],
    [84, 79, 76, 72],
  ];
  for (let bar = 0; bar < 4; bar++) {
    const t0 = bar * 2;
    for (const n of chords[bar]!) {
      const env = gain(ctx, 0, ctx.destination);
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(0.05, t0 + 0.3);
      env.gain.setValueAtTime(0.05, t0 + 1.8);
      env.gain.linearRampToValueAtTime(0, t0 + 2.2);
      const o = osc(ctx, 'sine', midi(n));
      o.connect(env);
      o.start(t0);
      o.stop(t0 + 2.25);
    }
    melody[bar]!.forEach((n, i) => {
      const t = t0 + i * 0.5;
      const env = gain(ctx, 0, ctx.destination);
      hit(env.gain, t, 0.22, 0.003, 0.5);
      const tri = osc(ctx, 'triangle', midi(n));
      const sparkle = osc(ctx, 'sine', midi(n) * 2);
      tri.connect(env);
      sparkle.connect(gain(ctx, 0.2, env));
      for (const o of [tri, sparkle]) {
        o.start(t);
        o.stop(t + 0.55);
      }
    });
  }
  return foldLoop(await ctx.startRendering(), loop);
}

