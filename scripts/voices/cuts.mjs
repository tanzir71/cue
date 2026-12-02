#!/usr/bin/env node
// Cuts the extra sound the speech model sometimes leaves after a phrase, and writes the clip index.
//
//   node scripts/voices/cuts.mjs          apply content/phrases/voices.cuts.json (npm run voices does this too)
//   node scripts/voices/cuts.mjs --scan   list clips with sound after a pause, to listen to
//
// Some clips run on after the phrase: a pause, then a second or so of unrelated syllables. Each
// entry in voices.cuts.json names the clip as it was generated (the first 16 hex digits of its
// SHA-256) and the second to end it at:  { "ar-ala-rasi": { "from": "1a2b...", "end": 0.95 } }.
// The cut keeps the MP3 frames up to that point (ffmpeg stream copy, no re-encode) and records
// { from, end } in voices.lock.json. A clip regenerated since its cut was chosen no longer matches
// "from", so it's left alone with a warning: listen to it and update or remove its entry.
// Needs ffmpeg on PATH, or FFMPEG=<path to ffmpeg>. See docs/phrases/README.md.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The first 16 hex digits of a file's SHA-256. */
export const sha16 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);

/** What to do with one cut: 'cut' it now, it's 'done' already, the clip is 'stale' (regenerated since), or 'missing'. */
export function cutAction(cut, entry, sha) {
  if (!entry || !sha) return 'missing';
  if (sha === cut.from) return 'cut';
  if (entry.cut && entry.cut.from === cut.from && entry.cut.end === cut.end) return 'done';
  return 'stale';
}

function ffmpeg(args) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8' });
  if (r.error && r.error.code === 'ENOENT') throw new Error(`ffmpeg wasn't found. Put it on PATH or set FFMPEG to its path.`);
  return r;
}

/** Applies content/phrases/voices.cuts.json to the clips in `lock` (and updates their lock entries). */
export function applyCuts({ root, lock, log = console.log }) {
  const path = join(root, 'content', 'phrases', 'voices.cuts.json');
  const cuts = existsSync(path) ? readJson(path) : {};
  const result = { cut: 0, done: 0, stale: [] };
  for (const [id, cut] of Object.entries(cuts)) {
    const entry = lock[id];
    const file = entry && resolve(root, entry.file);
    const action = cutAction(cut, entry, file && existsSync(file) ? sha16(file) : null);
    if (action === 'done') { result.done++; continue; }
    if (action !== 'cut') {
      result.stale.push(id);
      log(`${id}: the clip isn't the one its cut was chosen for (regenerated?). Listen to it, then update or remove its entry in voices.cuts.json.`);
      continue;
    }
    const tmp = `${file}.cut.mp3`;
    const r = ffmpeg(['-v', 'error', '-y', '-i', file, '-t', String(cut.end), '-c', 'copy', '-map_metadata', '-1', '-write_xing', '0', '-fflags', '+bitexact', '-f', 'mp3', tmp]);
    if (r.status !== 0 || !existsSync(tmp) || statSync(tmp).size < 1024) {
      rmSync(tmp, { force: true });
      throw new Error(`${id}: ffmpeg couldn't cut the clip. ${(r.stderr || '').trim()}`);
    }
    renameSync(tmp, file);
    entry.cut = { from: cut.from, end: cut.end };
    entry.bytes = statSync(file).size;
    result.cut++;
    log(`cut ${id} at ${cut.end} s`);
  }
  return result;
}

/** Writes public/phrases/index.json: which IDs have a clip, and a version per clip so caches pick up new ones. */
export function writeIndex({ root, outRoot, format, model, lock }) {
  const phrases = {};
  const versions = {};
  for (const [id, entry] of Object.entries(lock)) {
    const file = resolve(root, entry.file);
    if (!existsSync(file)) continue;
    (phrases[entry.lang] ??= []).push(id);
    versions[id] = sha16(file).slice(0, 8);
  }
  for (const list of Object.values(phrases)) list.sort();
  const sorted = Object.fromEntries(Object.keys(versions).sort().map((id) => [id, versions[id]]));
  mkdirSync(outRoot, { recursive: true });
  writeFileSync(join(outRoot, 'index.json'), JSON.stringify({ format, model, phrases, versions: sorted }, null, 2) + '\n');
}

/** Lists clips where sound (above -45 dBFS, 50 ms or longer) follows a pause of 0.3 s or more. Two-part proverbs show up too, so listen before cutting. */
export function scan({ root, lock, log = console.log }) {
  let found = 0;
  for (const [id, entry] of Object.entries(lock).sort(([a], [b]) => a.localeCompare(b))) {
    const file = resolve(root, entry.file);
    if (!existsSync(file)) continue;
    const text = ffmpeg(['-i', file, '-af', 'silencedetect=noise=-45dB:d=0.3', '-f', 'null', '-']).stderr || '';
    const duration = /Duration: (\d+):(\d+):([\d.]+)/.exec(text)?.slice(1).reduce((s, v) => s * 60 + Number(v), 0) ?? 0;
    const starts = [...text.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
    const pauses = [...text.matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)]
      .map((m) => ({ end: Number(m[1]), length: Number(m[2]) }))
      // a pause after some speech, followed by at least 50 ms of sound
      .filter((p) => p.end - p.length > 0.1 && (starts.find((s) => s > p.end) ?? duration) - p.end >= 0.05);
    if (!pauses.length) continue;
    found++;
    log(`${id.padEnd(26)} ${pauses.map((p) => `sound at ${p.end.toFixed(2)} s after a ${p.length.toFixed(2)} s pause`).join('; ')}`);
  }
  log(`${found} clip(s) with sound after a pause.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = process.cwd();
  const content = join(root, 'content', 'phrases');
  const config = readJson(join(content, 'voices.config.json'));
  const lockPath = join(content, 'voices.lock.json');
  const lock = existsSync(lockPath) ? readJson(lockPath) : {};
  try {
    if (process.argv.includes('--scan')) scan({ root, lock });
    else {
      const r = applyCuts({ root, lock });
      writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
      writeIndex({ root, outRoot: resolve(root, config.outDir), format: config.format, model: config.model, lock });
      console.log(`done: ${r.cut} cut, ${r.done} already cut, ${r.stale.length} to check`);
      if (r.stale.length) process.exit(1);
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
