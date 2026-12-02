// Measures how loud each voice chain is next to Natural, on the phrase recordings, so the trims in
// src/engine/audio/voices.ts keep every voice within 1 dB of Natural. Also reports RNNoise's delay.
// Run: node scripts/voices-loudness.mjs   (needs: npx playwright install chromium)
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(url);

const result = await page.evaluate(async (base) => {
  const voicesMod = await import(`${base}src/engine/audio/voices.ts`);
  const pitchUrl = (await import(`${base}src/engine/audio/worklets/pitch.worklet.ts?worker&url`)).default;
  const ns = await import(`${base}node_modules/@sapphi-red/web-noise-suppressor/dist/index.js`);
  const rnWorklet = (await import(`${base}node_modules/@sapphi-red/web-noise-suppressor/dist/rnnoise/workletProcessor.js?url`)).default;
  const rnWasm = (await import(`${base}node_modules/@sapphi-red/web-noise-suppressor/dist/rnnoise.wasm?url`)).default;
  const rnSimd = (await import(`${base}node_modules/@sapphi-red/web-noise-suppressor/dist/rnnoise_simd.wasm?url`)).default;

  const SR = 48000;
  // Speech: a few phrase clips back to back, in different languages.
  const ids = [['ar', 'ar-ala-rasi'], ['fr', 'fr-moutons'], ['es', 'es-pilas'], ['zh', 'zh-mamahuhu'], ['ms', 'ms-buah-tangan'], ['ar', 'ar-asal-basal']];
  const parts = [];
  for (const [l, id] of ids) {
    const ab = await (await fetch(`${base}phrases/${l}/${id}.mp3`)).arrayBuffer();
    const off = new OfflineAudioContext({ numberOfChannels: 1, length: 1, sampleRate: SR });
    parts.push((await off.decodeAudioData(ab)).getChannelData(0));
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const speech = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    speech.set(p, o);
    o += p.length;
  }
  const rmsDb = (d) => {
    let s = 0;
    for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    return 10 * Math.log10(s / d.length);
  };
  // Power over both channels: mono voices play on both sides, Cave's reverb is stereo.
  const stereoDb = (b) => {
    let s = 0;
    for (let c = 0; c < b.numberOfChannels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    }
    return 10 * Math.log10(s / (b.length * b.numberOfChannels));
  };

  const levels = {};
  for (const id of voicesMod.VOICE_IDS) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: total + SR * 3, sampleRate: SR });
    await ctx.audioWorklet.addModule(pitchUrl);
    const buf = ctx.createBuffer(1, total, SR);
    buf.copyToChannel(speech, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const inGain = ctx.createGain();
    src.connect(inGain);
    voicesMod.buildVoices(ctx, inGain, ctx.destination, id);
    src.start();
    const out = await ctx.startRendering();
    levels[id] = stereoDb(out);
  }
  const relative = Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, +(v - levels.natural).toFixed(2)]));

  // RNNoise delay: cross-correlate input and output on speech.
  const wasm = await ns.loadRnnoise({ url: rnWasm, simdUrl: rnSimd });
  const lead = SR; // one second of silence while the worklet loads its binary
  const ctx = new OfflineAudioContext({ numberOfChannels: 1, length: total + lead, sampleRate: SR });
  await ctx.audioWorklet.addModule(rnWorklet);
  const buf = ctx.createBuffer(1, total, SR);
  buf.copyToChannel(speech, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const rn = new ns.RnnoiseWorkletNode(ctx, { wasmBinary: wasm, maxChannels: 1 });
  src.connect(rn).connect(ctx.destination);
  src.start(lead / SR);
  ctx.suspend(0.05).then(() => new Promise((r) => setTimeout(r, 800))).then(() => ctx.resume());
  const out = (await ctx.startRendering()).getChannelData(0).subarray(lead);
  let best = 0;
  let bestLag = 0;
  for (let lag = 0; lag <= 2048; lag += 1) {
    let s = 0;
    for (let i = 20000; i < 20000 + 48000 && i + lag < out.length; i++) s += speech[i] * out[i + lag];
    if (s > best) {
      best = s;
      bestLag = lag;
    }
  }
  return { relative, rnnoiseDelaySamples: bestLag, rnnoiseRmsChangeDb: +(rmsDb(out) - rmsDb(speech)).toFixed(2) };
}, new URL(url).pathname);

console.log(JSON.stringify(result, null, 2));
await browser.close();
await server.close();
