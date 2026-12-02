#!/usr/bin/env node
// Builds the call extension (docs/build/extension.md) into dist-extension/ and zips it as
// release/cue-extension-<version>.zip. Works in PowerShell.
//   node scripts/extension.mjs                      talks to the live console
//   node scripts/extension.mjs --console=<url>      talks to another console, for example
//                                                   http://localhost:5173/cue/app/ (a dev build, not zipped)
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import preact from '@preact/preset-vite';
import { build } from 'vite';
import { manifest } from '../extension/manifest.ts';
import { brand } from '../src/brand.ts';

const ROOT = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const arg = process.argv.find((a) => a.startsWith('--console='));
const CONSOLE_URL = arg ? arg.slice('--console='.length) : new URL('app/', brand.siteUrl).href;
const dev = !!arg;
if (!/^https?:\/\/[^/]+\/(.*\/)?$/.test(CONSOLE_URL)) throw new Error(`The console URL must end with a slash: ${CONSOLE_URL}`);
const OUT = join(ROOT, dev ? 'dist-extension-dev' : 'dist-extension');

/** The popup only needs the console's Latin faces; drop Noto Arabic and Noto SC from its CSS. */
function latinFontsOnly() {
  return {
    name: 'cue:latin-fonts-only',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('src/styles/fonts.css')) return null;
      return code.replace(/@font-face\s*{[^}]*font-family:\s*'Noto[^}]*}/g, '');
    },
  };
}

function brandName() {
  return { name: 'cue:brand-name', transformIndexHtml: (html) => html.replaceAll('<title>Cue</title>', `<title>${brand.name}</title>`) };
}

const common = {
  configFile: false,
  root: ROOT,
  logLevel: 'warn',
  define: { __CONSOLE_URL__: JSON.stringify(CONSOLE_URL) },
  publicDir: false,
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// Content scripts can't be modules: one self-contained IIFE each.
for (const name of ['patch', 'relay', 'console']) {
  await build({
    ...common,
    build: { outDir: OUT, emptyOutDir: false, target: 'chrome116', minify: !dev, lib: { entry: join(ROOT, 'extension/src', `${name}.ts`), formats: ['iife'], name: `cue_${name}`, fileName: () => `${name}.js` } },
  });
}
await build({
  ...common,
  build: { outDir: OUT, emptyOutDir: false, target: 'chrome116', minify: !dev, lib: { entry: join(ROOT, 'extension/src/sw.ts'), formats: ['es'], fileName: () => 'sw.js' } },
});
await build({
  ...common,
  root: join(ROOT, 'extension'),
  base: './',
  plugins: [preact(), latinFontsOnly(), brandName()],
  build: { outDir: OUT, emptyOutDir: false, target: 'chrome116', minify: !dev, assetsInlineLimit: 0, rollupOptions: { input: join(ROOT, 'extension/popup.html') } },
});

mkdirSync(join(OUT, 'icons'), { recursive: true });
for (const s of [16, 32, 48, 128]) copyFileSync(join(ROOT, 'extension/icons', `icon-${s}.png`), join(OUT, 'icons', `icon-${s}.png`));
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest({ name: brand.name, version: pkg.version, consoleUrl: CONSOLE_URL }), null, 2)}\n`);

/* ---------- Zip (deflated, with fixed timestamps so the same build gives the same file) ---------- */

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

function zip(dir, target) {
  const DOS_TIME = 0;
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const local = [];
  const central = [];
  let offset = 0;
  for (const file of files(dir).sort()) {
    const name = Buffer.from(relative(dir, file).replace(/\\/g, '/'));
    const data = readFileSync(file);
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8);
    head.writeUInt16LE(DOS_TIME, 10);
    head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(name.length, 26);
    head.writeUInt16LE(0, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt16LE(DOS_TIME, 12);
    entry.writeUInt16LE(DOS_DATE, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    local.push(head, name, packed);
    central.push(entry, name);
    offset += head.length + name.length + packed.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  const count = central.length / 2;
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(target, Buffer.concat([...local, cd, end]));
}

if (dev) {
  console.log(`Built ${relative(ROOT, OUT)}/ for ${CONSOLE_URL} (load it unpacked; not zipped).`);
} else {
  const rel = join(ROOT, 'release');
  if (!existsSync(rel)) mkdirSync(rel);
  const target = join(rel, `cue-extension-${pkg.version}.zip`);
  zip(OUT, target);
  console.log(`Built ${relative(ROOT, OUT)}/ and ${relative(ROOT, target)} (${Math.round(statSync(target).size / 1024)} KB).`);
}
