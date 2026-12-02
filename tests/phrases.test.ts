import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface Item {
  id: string;
  native: string;
  say: string;
  meaning: string;
  literal?: string;
  note?: string;
  where?: string;
  locale?: string;
}
interface Pack {
  lang: string;
  categories: { id: string; name: string; items: Item[] }[];
}

const dir = join(import.meta.dirname, '..', 'content', 'phrases');
const packs: Pack[] = readdirSync(dir)
  .filter((f) => /^[a-z]{2}\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Pack);

describe('phrase packs', () => {
  it('has five packs', () => {
    expect(packs.map((p) => p.lang).sort()).toEqual(['ar', 'es', 'fr', 'ms', 'zh']);
  });

  it('every category has 8 items', () => {
    for (const pack of packs) {
      expect(pack.categories.map((c) => c.id)).toEqual(['idioms', 'proverbs', 'reactions', 'words']);
      for (const cat of pack.categories) expect(cat.items, `${pack.lang}/${cat.id}`).toHaveLength(8);
    }
  });

  it('IDs are unique across packs', () => {
    const ids = packs.flatMap((p) => p.categories.flatMap((c) => c.items.map((i) => i.id)));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(160);
  });

  it('every meaning is 22 characters or fewer', () => {
    for (const pack of packs)
      for (const cat of pack.categories)
        for (const item of cat.items) expect([...item.meaning].length, item.id).toBeLessThanOrEqual(22);
  });

  it('where is MY, ID or both when present', () => {
    for (const pack of packs)
      for (const cat of pack.categories)
        for (const item of cat.items) if (item.where !== undefined) expect(['MY', 'ID', 'both'], item.id).toContain(item.where);
  });
});
