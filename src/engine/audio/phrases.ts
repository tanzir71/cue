// Phrase clips (audio-engine.md, section 7): which phrases have a recording, loading a language's
// clips (four at a time), and cleaning each one up at decode. Playback goes through the engine.
import { signal } from '@preact/signals';
import { findItem, items, pack, type LangCode } from '../../content/phrases';
import { decodeFile, ensure, playPhrase } from './engine';
import { SR } from './factory/tools';
import { cleanClip } from './phraseDsp';

const BASE = import.meta.env.BASE_URL;
const CONCURRENCY = 4;

interface PhraseIndex {
  format: string;
  ids: Set<string>;
}

/** IDs that have a recording; null while `phrases/index.json` is loading. */
export const recorded = signal<Set<string> | null>(null);
/** Per language: loading its clips, ready, or failed (a clip or the index didn't load). */
export const langState = signal<Partial<Record<LangCode, 'loading' | 'ready' | 'error'>>>({});

let index: Promise<PhraseIndex> | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
let format = 'mp3';
/** Per clip, a short hash of its file (from the index), so a changed clip gets a new URL and caches fetch it again. */
let versions: Record<string, string> = {};

function setLang(lang: LangCode, state: 'loading' | 'ready' | 'error') {
  langState.value = { ...langState.peek(), [lang]: state };
}

/** Loads `phrases/index.json` once. A missing index means nothing is recorded yet; a network failure is an error. */
export function loadIndex(): Promise<PhraseIndex> {
  if (!index) {
    index = fetch(`${BASE}phrases/index.json`)
      .then(async (r) => {
        if (r.status === 404) return { format, ids: new Set<string>() };
        if (!r.ok) throw new Error(`index ${r.status}`);
        const json = (await r.json()) as { format?: string; phrases?: Record<string, string[]>; versions?: Record<string, string> };
        format = json.format ?? format;
        versions = json.versions ?? {};
        return { format, ids: new Set(Object.values(json.phrases ?? {}).flat()) };
      })
      .then((x) => {
        recorded.value = x.ids;
        return x;
      });
    index.catch(() => {
      index = null;
    });
  }
  return index;
}

/** The clip's URL, relative to the site, with its version once the index has loaded. */
export function clipUrl(id: string): string {
  const found = findItem(id);
  const v = versions[id];
  return `${BASE}phrases/${found?.pack.lang ?? id.split('-')[0]}/${id}.${format}${v ? `?v=${encodeURIComponent(v)}` : ''}`;
}

async function fetchClip(id: string): Promise<AudioBuffer> {
  await loadIndex().catch(() => undefined);
  const r = await fetch(clipUrl(id));
  if (!r.ok) throw new Error(`${id} ${r.status}`);
  const decoded = await decodeFile(await r.arrayBuffer());
  const clean = cleanClip(decoded.getChannelData(0), decoded.sampleRate);
  const out = new AudioBuffer({ length: Math.max(1, clean.length), sampleRate: SR, numberOfChannels: 1 });
  out.copyToChannel(clean, 0);
  return out;
}

/** The cleaned-up clip for a phrase, fetched and decoded once. */
export function phraseBuffer(id: string): Promise<AudioBuffer> {
  let p = buffers.get(id);
  if (!p) {
    p = fetchClip(id);
    p.catch(() => buffers.delete(id));
    buffers.set(id, p);
  }
  return p;
}

/** Fetches and decodes every recorded clip of a language, four at a time. Safe to call again. */
export async function loadLang(lang: LangCode): Promise<void> {
  // peek(): callers may run inside an effect, which mustn't retry every time the state changes.
  const state = langState.peek()[lang];
  if (state === 'loading' || state === 'ready') return;
  setLang(lang, 'loading');
  try {
    const { ids } = await loadIndex();
    const queue = pack(lang)
      .categories.flatMap((c) => items(lang, c.id))
      .map((i) => i.id)
      .filter((id) => ids.has(id));
    let failed = false;
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) await phraseBuffer(id).catch(() => (failed = true));
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    setLang(lang, failed ? 'error' : 'ready');
  } catch {
    setLang(lang, 'error');
  }
}

/** Clears a failed language (and a failed index) and loads it again. */
export function retryLang(lang: LangCode) {
  const next = { ...langState.peek() };
  delete next[lang];
  langState.value = next;
  return loadLang(lang);
}

let pending = 0;
/** Plays a phrase. Call from a press: the first press also unlocks audio. */
export async function sayPhrase(id: string) {
  ensure();
  const ticket = ++pending;
  const buffer = await phraseBuffer(id).catch(() => null);
  // A later press wins if this clip was still loading.
  if (!buffer || ticket !== pending) return;
  playPhrase(id, buffer);
}
