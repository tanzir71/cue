// Phrase packs, bundled at build time from content/phrases/. See docs/phrases/README.md.
import ar from '../../content/phrases/ar.json';
import fr from '../../content/phrases/fr.json';
import es from '../../content/phrases/es.json';
import zh from '../../content/phrases/zh.json';
import ms from '../../content/phrases/ms.json';

export type LangCode = 'ar' | 'fr' | 'es' | 'zh' | 'ms';
export type CategoryId = 'idioms' | 'proverbs' | 'reactions' | 'words';
export type Script = 'arabic' | 'latin' | 'han';
export type Where = 'MY' | 'ID' | 'both';

export interface PhraseItem {
  id: string;
  native: string;
  say: string;
  meaning: string;
  literal?: string;
  note?: string;
  tts?: string;
  where?: Where;
  locale?: string;
}

export interface PhraseCategory {
  id: CategoryId;
  name: string;
  items: PhraseItem[];
}

export interface PhrasePack {
  lang: LangCode;
  name: string;
  endonym: string;
  dir: 'ltr' | 'rtl';
  script: string;
  order: number;
  sayLabel: string;
  regions?: Partial<Record<Where, string>>;
  htmlLang?: Partial<Record<Where, string>>;
  categories: PhraseCategory[];
}

export const PACKS: PhrasePack[] = ([ar, fr, es, zh, ms] as unknown as PhrasePack[]).sort((a, b) => a.order - b.order);
export const LANGS: LangCode[] = PACKS.map((p) => p.lang);
export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'idioms', label: 'Idioms' },
  { id: 'proverbs', label: 'Proverbs' },
  { id: 'reactions', label: 'Reactions' },
  { id: 'words', label: 'Rare words' },
];

export function pack(lang: LangCode): PhrasePack {
  const p = PACKS.find((x) => x.lang === lang);
  if (!p) throw new Error(`No phrase pack ${lang}`);
  return p;
}

export function items(lang: LangCode, category: CategoryId): PhraseItem[] {
  return pack(lang).categories.find((c) => c.id === category)?.items ?? [];
}

export function findItem(id: string): { pack: PhrasePack; item: PhraseItem } | undefined {
  for (const p of PACKS) for (const c of p.categories) for (const item of c.items) if (item.id === id) return { pack: p, item };
  return undefined;
}

export function scriptOf(lang: LangCode): Script {
  return lang === 'ar' ? 'arabic' : lang === 'zh' ? 'han' : 'latin';
}

/** The lang attribute for an item's native text. */
export function htmlLang(p: PhrasePack, item: PhraseItem): string {
  if (p.lang === 'zh') return 'zh-Hans';
  if (item.where && p.htmlLang?.[item.where]) return p.htmlLang[item.where]!;
  return p.lang;
}

const sentence = (s: string) => (/[.!?…。！？]$/.test(s) ? s : `${s}.`);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Tooltip: native and romanisation, then meaning with the literal translation, the note and where it's used. */
export function phraseTooltip(p: PhrasePack, item: PhraseItem): string {
  const lines = [`${item.native}  ${item.say}`];
  lines.push(item.literal ? `${sentence(item.meaning)} Literally: ${sentence(lowerFirst(item.literal))}` : sentence(item.meaning));
  if (item.note) lines.push(item.note);
  if (item.where && p.regions?.[item.where]) lines.push(`Used in ${p.regions[item.where]}`);
  return lines.join('\n');
}

/** "Copy for chat": plain text that reads the same in Slack and any other chat. */
export function copyForChat(p: PhrasePack, item: PhraseItem): string {
  let text = `${item.native} (${item.say}): ${sentence(item.meaning)}`;
  if (item.literal) text += ` Literally "${lowerFirst(item.literal)}".`;
  if (item.where === 'MY' || item.where === 'ID') text += ` (${p.regions?.[item.where] ?? item.where})`;
  return text;
}
