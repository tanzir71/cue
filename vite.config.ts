/// <reference types="vitest/config" />
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { brand } from './src/brand.ts';
import { site } from './src/site.config.ts';
import { WASM_BINARY, WASM_LOADER } from './src/engine/video/models.ts';

const root = import.meta.dirname;
const base = process.env.BASE_PATH ?? '/cue/';
const version: string = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;
// The zip on the extension's release keeps its own version (the app's moves on with the desktop app).
const extensionZip = `cue-extension-${site.extensionVersion}.zip`;
/** Cue for Windows' installer on its GitHub release (scripts/desktop.mjs names it the same way). */
const desktopSetup = `Cue-Setup-${version}.exe`;
/** Cue for Windows (scripts/desktop.mjs): the console and the Pill window, served from the app's root. */
const desktop = process.env.VITE_TARGET === 'desktop';

// Every HTML entry. Pages that don't exist yet (later milestones) are skipped.
const pages = desktop
  ? ['app/index.html', 'desktop/pill.html']
  : ['index.html', 'privacy/index.html', 'credits/index.html', 'app/index.html', 'app/obs/index.html', 'install/index.html', 'download/index.html'];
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
    // Mic clean-up credits its noise suppressor (MIT) and RNNoise (BSD) from M4.
    MIC_CREDIT: site.micReady ? ' Mic clean-up uses RNNoise (BSD licence) through web-noise-suppressor by sapphi-red (MIT licence).' : '',
    // Camera looks and the OBS link arrive with the Desk in M5.
    CAMERA_CREDIT: site.deskReady ? ' Blur and Backdrop use MediaPipe and its selfie segmenter model by Google (Apache License 2.0). The OBS link uses obs-websocket-js (MIT licence).' : '',
    // The call extension, from M6: the zip on the GitHub release, and a line on the privacy page.
    EXTENSION_ZIP: extensionZip,
    EXTENSION_ZIP_URL: `${brand.repoUrl}/releases/download/${site.extensionRelease}/${extensionZip}`,
    EXTENSION_PRIVACY: site.extensionReleased
      ? ` The call extension only touches meeting pages (Meet, Teams, Zoom and Slack in the browser) and the console. It connects them over a link that stays on your computer, and sends nothing anywhere else.`
      : '',
    // Cue for Windows, from M7: the installer on its GitHub release, and lines on the landing, privacy and credits pages.
    DESKTOP_SETUP: desktopSetup,
    DESKTOP_SETUP_URL: `${brand.repoUrl}/releases/download/${site.desktopRelease}/${desktopSetup}`,
    DESKTOP_LINE: site.desktopReleased ? ` <a href="download/">${brand.name} for Windows</a> sets this up for you.` : '',
    DESKTOP_PRIVACY: site.desktopReleased
      ? ` ${brand.name} for Windows works the same way and keeps everything on your computer. Once a day it asks this site which version is current, and sends nothing else.`
      : '',
    DESKTOP_CREDIT: site.desktopReleased ? ` ${brand.name} for Windows is built with Tauri (MIT licence or Apache License 2.0). VB-CABLE is made by VB-Audio and installed separately.` : '',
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

/** Preloads the Latin faces used first: the wordmark's Sofia Sans Condensed 800, plus body text
 * (Sofia Sans 400) on the site or key labels (Semi Condensed 600) in the app. */
function preloadFonts(): Plugin {
  const wordmark = /sofia-sans-condensed-latin-800-normal[-\w]*\.woff2$/;
  const body = /(?<!condensed-)sofia-sans-latin-400-normal[-\w]*\.woff2$/;
  const keys = /sofia-sans-semi-condensed-latin-600-normal[-\w]*\.woff2$/;
  return {
    name: 'cue:preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) => {
        if (!ctx.bundle) return [];
        const files = Object.keys(ctx.bundle);
        const wanted = ctx.path.includes('/app/') ? [wordmark, keys] : [wordmark, body];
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

/** MediaPipe's WASM for the camera looks, served from `<base>models/` next to the model (never from a CDN).
 * It is copied from @mediapipe/tasks-vision at build time rather than committed. */
function mediapipeWasm(): Plugin {
  const dir = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm');
  const files = [WASM_LOADER, WASM_BINARY];
  const type = (f: string) => (f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
  return {
    name: 'cue:mediapipe-wasm',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        const file = files.find((f) => path === `${base}models/${f}`);
        if (!file) return next();
        res.setHeader('Content-Type', type(file));
        res.end(readFileSync(resolve(dir, file)));
      });
    },
    generateBundle() {
      for (const f of files) this.emitFile({ type: 'asset', fileName: `models/${f}`, source: readFileSync(resolve(dir, f)) });
    },
  };
}

/** `desktop/version.json` on the site: Cue for Windows reads it to say when a newer version is out. */
function desktopVersion(): Plugin {
  return {
    name: 'cue:desktop-version',
    apply: 'build',
    generateBundle() {
      if (!desktop) this.emitFile({ type: 'asset', fileName: 'desktop/version.json', source: `${JSON.stringify({ version })}\n` });
    },
  };
}

/** The app's web manifest, built from src/brand.ts. Only /app/ links it. */
function appManifest(): Plugin {
  const json = () =>
    JSON.stringify(
      {
        name: brand.name,
        short_name: brand.name,
        description: 'Sound pads, a bleep key and a live switch for calls, streams and recordings.',
        id: `${base}app/`,
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#eceef4',
        theme_color: '#eceef4',
        icons: [
          { src: '../icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '../icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '../icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      2,
    );
  return {
    name: 'cue:app-manifest',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0]?.endsWith('/app/manifest.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json');
          res.end(json());
        } else next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'app/manifest.webmanifest', source: json() });
    },
  };
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version), __DESKTOP__: JSON.stringify(desktop) },
  plugins: [
    preact(),
    brandHtml(),
    preloadFonts(),
    appManifest(),
    mediapipeWasm(),
    desktopVersion(),
    VitePWA({
      // The desktop app's files are on the computer already.
      disable: desktop,
      // A new version waits until every console tab is closed, so a deploy never reloads one mid-show.
      // src/app/main.tsx takes it straight away when the page has only just opened.
      registerType: 'prompt',
      injectRegister: false,
      manifest: false,
      workbox: {
        // The app shell, its fonts, code and the phrase index work offline after the first visit.
        // Chinese font subsets (5 MB), phrase clips and the camera's segmentation files (15 MB) are
        // cached when first used instead.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,wasm}', 'phrases/index.json'],
        globIgnores: ['**/noto-sans-sc-*.woff2', 'phrases/**/*.mp3', 'og.png', 'models/**', 'app/obs/**'],
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts-v1', expiration: { maxEntries: 200 } },
          },
          {
            // A language's clips are cached as it is opened, so it plays offline from then on.
            urlPattern: ({ url }) => url.pathname.includes('/phrases/') && url.pathname.endsWith('.mp3'),
            handler: 'CacheFirst',
            options: { cacheName: 'phrases-v1', expiration: { maxEntries: 400 }, cacheableResponse: { statuses: [200] } },
          },
          {
            // Blur and Backdrop work offline once they have been used.
            urlPattern: ({ url }) => url.pathname.includes('/models/'),
            handler: 'CacheFirst',
            options: { cacheName: 'models-v1', expiration: { maxEntries: 8 }, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rolldownOptions: { input },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
