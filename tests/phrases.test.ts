// Phrase packs (content/phrases/*.json) and the clean-up applied to each clip at decode.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { copyForChat, findItem, phraseTooltip, type PhrasePack } from '../src/content/phrases';
import { cleanClip, normaliseGain, trimBounds } from '../src/engine/audio/phraseDsp';

const DIR = join(__dirname, '..', 'content', 'phrases');
const packs: PhrasePack[] = readdirSync(DIR)
  .filter((f) => /^[a-z]{2}\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as PhrasePack);

describe('phrase packs', () => {
  it('has the five packs', () => {
    expect(packs.map((p) => p.lang).sort()).toEqual(['ar', 'es', 'fr', 'ms', 'zh']);
  });

  it('every category has 8 items, in the four categories', () => {
    for (const p of packs) {
      expect(p.categories.map((c) => c.id), p.lang).toEqual(['idioms', 'proverbs', 'reactions', 'words']);
      for (const c of p.categories) expect(c.items, `${p.lang}/${c.id}`).toHaveLength(8);
    }
  });

  it('IDs are unique across packs', () => {
    const ids = packs.flatMap((p) => p.categories.flatMap((c) => c.items.map((i) => i.id)));
    expect(ids).toHaveLength(160);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every meaning is 22 characters or fewer', () => {
    for (const p of packs)
      for (const c of p.categories)
        for (const i of c.items) expect([...i.meaning].length, `${i.id}: ${i.meaning}`).toBeLessThanOrEqual(22);
  });

  it('where is MY, ID or both when present', () => {
    for (const p of packs)
      for (const c of p.categories)
        for (const i of c.items) if (i.where !== undefined) expect(['MY', 'ID', 'both'], i.id).toContain(i.where);
  });

  it('every item has native text, a romanisation and a meaning', () => {
    for (const p of packs)
      for (const c of p.categories)
        for (const i of c.items) {
          expect(i.native.trim(), i.id).not.toBe('');
          expect(i.say.trim(), i.id).not.toBe('');
          expect(i.meaning.trim(), i.id).not.toBe('');
        }
  });

  it('keeps the five "When pigs fly" idioms', () => {
    for (const id of ['ar-fil-mishmish', 'fr-poules', 'es-ranas', 'zh-taiyang-xibian', 'ms-kucing-bertanduk']) expect(findItem(id), id).toBeDefined();
  });
});

describe('copy for chat and tooltips', () => {
  it('reads like the spec example', () => {
    const { pack, item } = findItem('ar-ala-rasi')!;
    expect(copyForChat(pack, item)).toBe(`على راسي ('ala rasi): With pleasure. Literally "on my head".`);
    expect(phraseTooltip(pack, item).split('\n')[1]).toBe('With pleasure. Literally: on my head.');
  });

  it('adds the region for Malaysia-only and Indonesia-only items', () => {
    const { pack, item } = findItem('ms-jam-karet')!;
    expect(copyForChat(pack, item).endsWith('(Indonesia)')).toBe(true);
    expect(phraseTooltip(pack, item)).toContain('Used in Indonesia');
  });
});

describe('phrase clean-up', () => {
  const SR = 48000;
  const tone = (seconds: number, amp: number) => Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => amp * Math.sin((2 * Math.PI * 440 * i) / SR));

  it('trims silence but keeps 30 ms either side', () => {
    const lead = new Float32Array(SR / 2);
    const body = tone(0.5, 0.5);
    const data = new Float32Array(lead.length + body.length + lead.length);
    data.set(body, lead.length);
    const { start, end } = trimBounds(data, SR);
    const keep = 0.03 * SR;
    // The sine's first sample is 0, so the first audible sample is a few samples in.
    expect(start).toBeGreaterThanOrEqual(lead.length - keep);
    expect(start).toBeLessThan(lead.length - keep + 5);
    expect(end).toBeLessThanOrEqual(lead.length + body.length + keep);
    expect(end).toBeGreaterThan(lead.length + body.length + keep - 5);
  });

  it('treats noise below -50 dBFS as silence', () => {
    const data = new Float32Array(SR).fill(0.002); // about -54 dBFS
    data.set(tone(0.1, 0.5), SR / 2);
    const { start } = trimBounds(data, SR);
    expect(start).toBeGreaterThan(SR / 2 - 0.03 * SR - 2);
  });

  it('brings a quiet clip to an RMS of -20 dBFS', () => {
    const out = cleanClip(tone(1, 0.05), SR);
    const rms = Math.sqrt(out.reduce((s, x) => s + x * x, 0) / out.length);
    expect(20 * Math.log10(rms)).toBeCloseTo(-20, 1);
  });

  it('never lets the peak pass -1 dBFS', () => {
    // A short click in a quiet clip: reaching -20 dBFS RMS would push the click past full scale.
    const data = tone(1, 0.01);
    data[1000] = 0.9;
    const gain = normaliseGain(data);
    expect(0.9 * gain).toBeCloseTo(Math.pow(10, -1 / 20), 5);
  });

  it('leaves a silent clip alone', () => {
    expect(trimBounds(new Float32Array(100), SR)).toEqual({ start: 0, end: 0 });
    expect(normaliseGain(new Float32Array(100))).toBe(1);
  });
});

describe('phrase clips', () => {
  const ROOT = join(__dirname, '..');
  const read = <T>(path: string) => JSON.parse(readFileSync(join(ROOT, path), 'utf8')) as T;
  type LockEntry = { lang: string; file: string; cut?: { from: string; end: number } };
  const lock = read<Record<string, LockEntry>>('content/phrases/voices.lock.json');
  const cuts = read<Record<string, { from: string; end: number }>>('content/phrases/voices.cuts.json');
  const index = read<{ phrases: Record<string, string[]>; versions: Record<string, string> }>('public/phrases/index.json');

  it('has every cut in voices.cuts.json applied (npm run voices:cuts)', () => {
    for (const [id, cut] of Object.entries(cuts)) {
      expect(cut.end, id).toBeGreaterThan(0.3);
      expect(lock[id]?.cut, id).toEqual(cut);
    }
  });

  it('versions every clip in the index by its file, so caches fetch a changed clip again', () => {
    const ids = Object.values(index.phrases).flat().sort();
    expect(Object.keys(index.versions).sort()).toEqual(ids);
    for (const id of ids) {
      const sha = createHash('sha256').update(readFileSync(join(ROOT, lock[id]!.file))).digest('hex');
      expect(index.versions[id], id).toBe(sha.slice(0, 8));
    }
  });
});
