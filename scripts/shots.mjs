#!/usr/bin/env node
// Builds the site, serves it with `vite preview` and saves screenshots to .shots/ (gitignored).
//
//   node scripts/shots.mjs            build, then shoot every page that exists
//   node scripts/shots.mjs --no-build shoot the existing dist/
//   node scripts/shots.mjs --og       also write public/og.png (1200 x 630, the top of the 1440 landing)
//
// Chromium only (npx playwright install chromium).

import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT = join(ROOT, '.shots');
const argv = process.argv.slice(2);
const base = process.env.BASE_PATH ?? '/cue/';

if (!argv.includes('--no-build')) {
  await build({ logLevel: 'warn' });
}
mkdirSync(OUT, { recursive: true });

const server = await preview({ preview: { port: 4818, strictPort: false, open: false }, logLevel: 'warn' });
const origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '').replace(new RegExp(`${base.replace(/\/$/, '')}$`), '') ?? 'http://localhost:4818';
const url = (path) => `${origin}${base}${path}`;

/** name, path, viewport width, optional element selector to shoot instead of the full page */
const shots = [
  { name: 'landing-1440', path: '', width: 1440, full: true },
  { name: 'landing-390', path: '', width: 390, full: true },
];
if (existsSync(join(ROOT, 'privacy', 'index.html'))) shots.push({ name: 'privacy-1440', path: 'privacy/', width: 1440, full: true });
if (existsSync(join(ROOT, 'credits', 'index.html'))) shots.push({ name: 'credits-390', path: 'credits/', width: 390, full: true });
if (existsSync(join(ROOT, 'install', 'index.html'))) shots.push({ name: 'install-1440', path: 'install/', width: 1440, full: true }, { name: 'install-390', path: 'install/', width: 390, full: true });
if (existsSync(join(ROOT, 'download', 'index.html'))) shots.push({ name: 'download-1440', path: 'download/', width: 1440, full: true }, { name: 'download-390', path: 'download/', width: 390, full: true });
if (existsSync(join(ROOT, 'app', 'index.html'))) {
  shots.push(
    { name: 'app-1440', path: 'app/', width: 1440, full: true },
    { name: 'app-390', path: 'app/', width: 390, full: true },
    { name: 'deck', path: 'app/?size=deck', width: 1440, selector: '.console' },
    { name: 'pill', path: 'app/?size=pill', width: 1440, selector: '.console' },
    { name: 'deck-phrases', path: 'app/?size=deck&board=phrases', width: 1440, selector: '.console' },
    { name: 'desk', path: 'app/?size=desk', width: 1440, selector: '.console' },
    { name: 'desk-phrases', path: 'app/?size=desk&board=phrases', width: 1440, selector: '.console' },
    // Store listing screenshots for the call extension (1280 x 800, docs/build/store-listing.md).
    { name: 'store-deck', path: 'app/?size=deck', width: 1280, height: 800 },
    { name: 'store-desk', path: 'app/?size=desk', width: 1280, height: 800 },
  );
}
if (existsSync(join(ROOT, 'app', 'obs', 'index.html'))) shots.push({ name: 'obs', path: 'app/obs/', width: 1920 });

/** Runs in the page: static text blocks and exhibits (with everything they draw) must not overlap. */
function findOverlaps() {
  const sel = 'main h1, main h2, main h3, main p, main .btn, main [data-exhibit], nav a, footer a, footer p';
  const boxes = [];
  for (const e of document.querySelectorAll(sel)) {
    if (e.closest('[data-exhibit]') !== null && !e.matches('[data-exhibit]')) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    let { left, top, right, bottom } = r;
    if (e.matches('[data-exhibit]')) {
      for (const c of e.querySelectorAll('*')) {
        const q = c.getBoundingClientRect();
        if (!q.width || !q.height) continue;
        left = Math.min(left, q.left); top = Math.min(top, q.top); right = Math.max(right, q.right); bottom = Math.max(bottom, q.bottom);
      }
    }
    const name = e.dataset.exhibit ? `exhibit ${e.dataset.exhibit}` : `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 24)}"`;
    boxes.push({ e, name, left, top, right, bottom });
  }
  const out = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 1 && oy > 1) out.push(`${a.name} / ${b.name}`);
    }
  }
  return out;
}

const browser = await chromium.launch();
const failures = [];
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height ?? (shot.width === 1920 ? 1080 : 900) }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // The OBS overlay keeps trying to reach OBS, which isn't running here; the browser logs each try.
    const expected = (t) => shot.name === 'obs' && /^WebSocket connection to 'ws:\/\/127\.0\.0\.1:4455\//.test(t);
    page.on('console', (m) => { if (m.type() === 'error' && !expected(m.text())) errors.push(m.text()); });
    const thirdParty = [];
    page.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) thirdParty.push(r.url()); });
    await page.goto(url(shot.path), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const file = join(OUT, `${shot.name}.png`);
    if (shot.selector) {
      const el = page.locator(shot.selector).first();
      if (await el.count()) await el.screenshot({ path: file });
      else failures.push(`${shot.name}: ${shot.selector} not found`);
    } else {
      await page.screenshot({ path: file, fullPage: !!shot.full });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) failures.push(`${shot.name}: scrolls sideways by ${overflow}px`);
    if (shot.full) for (const o of await page.evaluate(findOverlaps)) failures.push(`${shot.name}: overlap ${o}`);
    for (const e of errors) failures.push(`${shot.name}: ${e}`);
    for (const r of thirdParty) failures.push(`${shot.name}: third-party request ${r}`);
    console.log(`shot ${shot.name}`);
    await page.close();
  }

  if (argv.includes('--og')) {
    // The top of the 1440 landing (nav and hero), 1320 x 693 CSS px, scaled to 1200 x 630.
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1200 / 1320 });
    await page.goto(url(''), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(ROOT, 'public', 'og.png'), clip: { x: 60, y: 0, width: 1320, height: 693 } });
    console.log('wrote public/og.png');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}

if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nSaved to .shots/`);
