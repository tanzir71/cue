#!/usr/bin/env node
// Generates phrase audio with the owner's Speechify CLI.
//
//   node scripts/voices/generate.mjs --sample        one phrase per voice locale (six), for a listening check
//   node scripts/voices/generate.mjs                 every phrase that is missing or has changed
//   node scripts/voices/generate.mjs --lang ar       one language
//   node scripts/voices/generate.mjs --id ar-ala-rasi  one phrase
//   node scripts/voices/generate.mjs --force         regenerate even if unchanged
//   node scripts/voices/generate.mjs --dry-run       print the commands, run nothing
//
// Reads content/phrases/<lang>.json and content/phrases/voices.config.json.
// Every language uses the owner's cloned voice ("@cloned" in the config). Its ID comes from
// the CUE_CLONED_VOICE_ID environment variable or content/phrases/voices.local.json
// ({ "clonedVoiceId": "..." }, gitignored), so it never lands in the public repo.
// Writes public/phrases/<lang>/<id>.<format>, public/phrases/index.json
// and content/phrases/voices.lock.json, then applies the cuts in content/phrases/voices.cuts.json
// (scripts/voices/cuts.mjs). See docs/phrases/README.md.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { applyCuts, writeIndex } from './cuts.mjs';

const ROOT = process.cwd();
const CONTENT = join(ROOT, 'content', 'phrases');
const CONFIG_PATH = join(CONTENT, 'voices.config.json');
const LOCK_PATH = join(CONTENT, 'voices.lock.json');
const LOCAL_PATH = join(CONTENT, 'voices.local.json');

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const opts = { sample: flag('--sample'), force: flag('--force'), dryRun: flag('--dry-run'), lang: option('--lang'), id: option('--id') };

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const config = readJson(CONFIG_PATH);
if (!config.configured && !opts.dryRun) {
  console.error('voices.config.json is not configured yet. Read the Speechify CLI --help, fill "cli", set "configured": true. See docs/phrases/README.md.');
  process.exit(2);
}
const lock = existsSync(LOCK_PATH) ? readJson(LOCK_PATH) : {};
const local = existsSync(LOCAL_PATH) ? readJson(LOCAL_PATH) : {};
const clonedId = (process.env.CUE_CLONED_VOICE_ID || local.clonedVoiceId || '').trim();

function resolveVoice(name) {
  if (name !== '@cloned') return name;
  if (clonedId) return clonedId;
  if (opts.dryRun) return '<cloned-voice-id>';
  console.error('The owner\'s cloned voice ID is not set. Find it with the Speechify CLI, then put it in content/phrases/voices.local.json as { "clonedVoiceId": "..." } (gitignored) or set CUE_CLONED_VOICE_ID. Do not fall back to a stock voice. See docs/phrases/README.md.');
  process.exit(2);
}
const outRoot = resolve(ROOT, config.outDir);

function loadPacks() {
  return Object.keys(config.languages)
    .filter((lang) => !opts.lang || lang === opts.lang)
    .map((lang) => readJson(join(CONTENT, `${lang}.json`)));
}

function jobsFor(pack) {
  const cfg = config.languages[pack.lang];
  const voice = { label: cfg.voice, id: resolveVoice(cfg.voice), locale: cfg.locale };
  const items = pack.categories.flatMap((c) => c.items);
  // --sample: the first item for each locale the pack uses (two for the Malay & Indonesian pack)
  const firstPerLocale = () => { const seen = new Set(); return items.filter((it) => { const l = it.locale ?? voice.locale; if (seen.has(l)) return false; seen.add(l); return true; }); };
  const chosen = opts.sample ? firstPerLocale() : items.filter((it) => !opts.id || it.id === opts.id);
  return chosen.map((item) => {
    const text = item.tts ?? item.native;
    const locale = item.locale ?? voice.locale; // per-item override, e.g. Indonesian items in the Malay & Indonesian pack
    const file = opts.sample ? join(outRoot, '_samples', `${item.locale ?? voice.locale}.${config.format}`) : join(outRoot, pack.lang, `${item.id}.${config.format}`);
    const hash = createHash('sha256')
      .update(JSON.stringify({ text, voice: voice.id, locale, model: config.model, format: config.format, args: config.cli.args }))
      .digest('hex').slice(0, 16);
    return { pack, item, text, file, hash, voice, locale };
  });
}

function quoteForShell(arg) {
  return /[\s"&|<>^]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg;
}

function run(job) {
  const tmp = join(tmpdir(), `phrase-${job.item.id}-${process.pid}.txt`);
  writeFileSync(tmp, job.text, 'utf8');
  const values = {
    '{text}': job.text, '{textFile}': tmp, '{voice}': job.voice.id, '{model}': config.model,
    '{locale}': job.locale, '{lang}': job.pack.lang, '{format}': config.format, '{out}': job.file,
  };
  const args = config.cli.args.map((a) => Object.entries(values).reduce((s, [k, v]) => s.split(k).join(v), a));
  mkdirSync(join(job.file, '..'), { recursive: true });
  if (opts.dryRun) {
    console.log(`[dry-run] ${config.cli.command} ${args.map(quoteForShell).join(' ')}`);
    rmSync(tmp, { force: true });
    return { ok: true, dry: true };
  }
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    // With a shell (Windows .cmd shims), pass one quoted command line rather than an args array,
    // which Node deprecates for shell spawns.
    const line = config.cli.shell ? [config.cli.command, ...args.map(quoteForShell)].join(' ') : null;
    last = spawnSync(line ?? config.cli.command, line ? [] : args, {
      shell: !!config.cli.shell,
      input: config.cli.textVia === 'stdin' ? job.text : undefined,
      encoding: 'utf8',
      timeout: 120000,
    });
    const made = existsSync(job.file) && statSync(job.file).size > 1024;
    if (last.status === 0 && made) { rmSync(tmp, { force: true }); return { ok: true }; }
    if (last.error && last.error.code === 'ENOENT') break; // the CLI is not on PATH; retrying will not help
    if (attempt < 3) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 2000);
  }
  rmSync(tmp, { force: true });
  const reason = last?.error?.message || (last?.stderr || '').trim().split('\n').slice(-3).join(' ') || `exit ${last?.status}`;
  return { ok: false, reason };
}

const jobs = loadPacks().flatMap(jobsFor);
let made = 0, skipped = 0; const failed = [];
for (const job of jobs) {
  const prev = lock[job.item.id];
  const upToDate = !opts.sample && !opts.force && prev && prev.hash === job.hash && existsSync(job.file);
  if (upToDate) { skipped++; continue; }
  const result = run(job);
  if (!result.ok) { failed.push(`${job.item.id}: ${result.reason}`); continue; }
  if (result.dry) continue;
  made++;
  console.log(`made ${job.item.id} (${job.voice.label}, ${job.locale}) -> ${job.file.replace(ROOT, '.')}`);
  if (!opts.sample) {
    lock[job.item.id] = {
      lang: job.pack.lang, hash: job.hash, voice: job.voice.label, locale: job.locale, model: config.model,
      file: job.file.replace(ROOT + (process.platform === 'win32' ? '\\' : '/'), '').replace(/\\/g, '/'),
      bytes: statSync(job.file).size,
    };
  }
  if (config.delayMs) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, config.delayMs);
}
let stale = [];
if (!opts.sample && !opts.dryRun) {
  writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + '\n');
  // Some clips run on after the phrase; cut the ones listed in voices.cuts.json.
  try {
    stale = applyCuts({ root: ROOT, lock }).stale;
  } catch (e) {
    failed.push(e instanceof Error ? e.message : String(e));
  }
  writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + '\n');
  writeIndex({ root: ROOT, outRoot, format: config.format, model: config.model, lock });
}
console.log(`done: ${made} made, ${skipped} unchanged, ${failed.length} failed${stale.length ? `, ${stale.length} cut(s) to check` : ''}`);
if (failed.length) { console.error(failed.join('\n')); process.exit(1); }
