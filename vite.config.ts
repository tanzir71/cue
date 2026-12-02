/// <reference types="vitest/config" />
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { brand } from './src/brand.ts';
import { site } from './src/site.config.ts';

const root = import.meta.dirname;
const base = process.env.BASE_PATH ?? '/cue/';

// Every HTML entry. Pages that don't exist yet (later milestones) are skipped.
const pages = ['index.html', 'privacy/index.html', 'credits/index.html', 'app/index.html', 'app/obs/index.html', 'install/index.html'];
const input = Object.fromEntries(
  pages.filter((p) => existsSync(resolve(root, p))).map((p) => [p.replace(/\/?index\.html$/, '') || 'main', resolve(root, p)]),
);

/** The hero's small note while features are still on the way (docs/milestones.md). */
function statusNote(): string {
  if (site.deskReady) return 'Free. Runs in Chrome and Edge. Nothing to install.';
  if (site.micReady) return 'Pads, phrases and voice tools are live. The full desk and camera are on the way.';
  if (site.phrasesReady) return 'Pads and phrases are live. Voice and camera tools are on the way.';
  if (site.consoleReady) return 'Sound pads are live. Phrases, voice and camera tools are on the way.';
  return 'Being built in public. The console opens here in the next update.';
}

/** Replaces %BRAND_NAME% and friends in HTML, so a rename is one edit in src/brand.ts and the flags drive the buttons. */
function brandHtml(): Plugin {
  const chromeHref = site.extensionReady && site.storeUrl ? site.storeUrl : 'install/';
  const values: Record<string, string> = {
    BRAND_NAME: brand.name,
    REPO_URL: brand.repoUrl,
    SITE_URL: brand.siteUrl,
    OWNER_URL: brand.ownerUrl,
    OWNER_SITE: brand.ownerSite,
    OPEN_LABEL: site.consoleReady ? 'Open the console' : 'Follow the build',
    OPEN_HREF: site.consoleReady ? 'app/' : brand.repoUrl,
    STATUS_NOTE: statusNote(),
    // The phrase line joins the credits page in M3, with the phrase board.
    PHRASE_CREDIT: site.phrasesReady ? ' Every phrase is spoken in Tanzir’s own voice, cloned and generated with Speechify.' : '',
    CHROME_BUTTON: site.extensionReleased ? `
              <a class="button button--secondary" href="${chromeHref}">Add to Chrome</a>` : '',
  };
  return {
    name: 'cue:brand-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/%([A-Z_]+)%/g, (m, k: string) => values[k] ?? m),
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
