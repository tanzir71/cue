#!/usr/bin/env node
// Builds Cue for Windows: the console (the same web app as the site, served from the app's root) in a
// Tauri shell. See docs/build/desktop-apps.md, layer 5.
//
//   node scripts/desktop.mjs            the console in dist-desktop/, then the installer in release/
//   node scripts/desktop.mjs --web      only the console in dist-desktop/
//   node scripts/desktop.mjs --dev      the console in dist-desktop/, then a debug build of the app, and run it
//
// Needs Rust (stable, MSVC) and the Visual Studio C++ build tools. WebView2 comes with Windows 11.

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const shell = join(root, 'desktop', 'src-tauri');
const argv = process.argv.slice(2);
const only = (flag) => argv.includes(flag);

async function buildConsole() {
  // vite.config.ts reads these when it loads.
  process.env.BASE_PATH = '/';
  process.env.VITE_TARGET = 'desktop';
  const { build } = await import('vite');
  await build({ root, logLevel: 'warn', build: { outDir: join(root, 'dist-desktop'), emptyOutDir: true } });
  console.log('console built in dist-desktop/');
}

function run(command, args, cwd = root) {
  const line = [command, ...args].join(' ');
  const r = spawnSync(line, { cwd, stdio: 'inherit', shell: true });
  if (r.status !== 0) {
    console.error(`failed: ${line}`);
    process.exit(r.status ?? 1);
  }
}

await buildConsole();
if (only('--web')) process.exit(0);

if (only('--dev')) {
  run('cargo', ['build'], shell);
  run(join(shell, 'target', 'debug', 'cue.exe'), []);
} else {
  run('npx', ['tauri', 'build'], shell);
  // tauri.conf.json takes its version from package.json.
  const conf = JSON.parse(readFileSync(join(shell, 'tauri.conf.json'), 'utf8'));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const made = join(shell, 'target', 'release', 'bundle', 'nsis', `${conf.productName}_${version}_x64-setup.exe`);
  if (!existsSync(made)) {
    console.error(`the installer isn't where it should be: ${made}`);
    process.exit(1);
  }
  mkdirSync(join(root, 'release'), { recursive: true });
  const out = join(root, 'release', `Cue-Setup-${version}.exe`);
  copyFileSync(made, out);
  console.log(`installer: ${out.replace(root, '.')}`);
}
