#!/usr/bin/env node
// Renders the app icons (public/icons/) from public/favicon.svg with Playwright.
//   node scripts/icons.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public', 'icons');
mkdirSync(OUT, { recursive: true });
const svg = readFileSync(join(ROOT, 'public', 'favicon.svg'), 'utf8');
// Maskable: full-bleed cobalt, artwork scaled to 80% so the dot stays inside the safe zone.
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2b3bd4"/><g transform="translate(6.4 6.4) scale(0.8)">${inner}</g></svg>`;

const browser = await chromium.launch();
const shoot = async (markup, size, file) => {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('<svg', `<svg width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: join(OUT, file), omitBackground: true });
  await page.close();
  console.log(`wrote public/icons/${file}`);
};
await shoot(svg, 192, 'icon-192.png');
await shoot(svg, 512, 'icon-512.png');
await shoot(maskable, 512, 'icon-maskable-512.png');
// The call extension's icons (extension/icons/).
const EXT = join(ROOT, 'extension', 'icons');
mkdirSync(EXT, { recursive: true });
for (const size of [16, 32, 48, 128]) await shoot(svg, size, `../../extension/icons/icon-${size}.png`);
await browser.close();
