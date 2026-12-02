/// <reference types="vitest/config" />
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { brand } from './src/brand.ts';

const root = import.meta.dirname;
const base = process.env.BASE_PATH ?? '/cue/';

// Every HTML entry. Pages that don't exist yet (later milestones) are skipped.
const pages = ['index.html', 'privacy/index.html', 'credits/index.html', 'app/index.html', 'app/obs/index.html', 'install/index.html'];
const input = Object.fromEntries(
  pages.filter((p) => existsSync(resolve(root, p))).map((p) => [p.replace(/\/?index\.html$/, '') || 'main', resolve(root, p)]),
);

/** Replaces %BRAND_NAME% and friends in HTML, so a rename is one edit in src/brand.ts. */
function brandHtml(): Plugin {
  const values: Record<string, string> = {
    BRAND_NAME: brand.name,
    REPO_URL: brand.repoUrl,
    SITE_URL: brand.siteUrl,
    OWNER_URL: brand.ownerUrl,
    OWNER_SITE: brand.ownerSite,
  };
  return {
    name: 'cue:brand-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/%(BRAND_NAME|REPO_URL|SITE_URL|OWNER_URL|OWNER_SITE)%/g, (_, k: string) => values[k] ?? ''),
    },
  };
}

/** Preloads the two Latin faces used above the fold: Sofia Sans Condensed 800 and Sofia Sans 400. */
function preloadFonts(): Plugin {
  const wanted = [/sofia-sans-condensed-latin-800-normal[-\w]*\.woff2$/, /(?<!condensed-)sofia-sans-latin-400-normal[-\w]*\.woff2$/];
  return {
    name: 'cue:preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) => {
        if (!ctx.bundle) return [];
        const files = Object.keys(ctx.bundle);
        return wanted
          .map((re) => files.find((f) => re.test(f)))
          .filter((f): f is string => !!f)
          .map((f) => ({
            tag: 'link',
            attrs: { rel: 'preload', href: base + f, as: 'font', type: 'font/woff2', crossorigin: '' },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [preact(), brandHtml(), preloadFonts()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rolldownOptions: { input },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
