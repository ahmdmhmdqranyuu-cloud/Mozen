#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const webappDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'webapp');

if (!fs.existsSync(distDir) || !fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('ERROR: dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

fs.rmSync(webappDir, { recursive: true, force: true });
fs.mkdirSync(webappDir, { recursive: true });
fs.cpSync(distDir, webappDir, { recursive: true });

// Remove redundant data JSON copies if present (TypeScript already bundles data modules cleanly)
const webappDataDir = path.join(webappDir, 'data');
if (fs.existsSync(webappDataDir)) {
  fs.rmSync(webappDataDir, { recursive: true, force: true });
}

// Keep native APK size lean: native audio/ lives in android/app/src/main/assets/audio/.
// Keep only qiyam_last_third.mp3 inside webapp/audio/ (any track missing in audio/ can live there if needed).
const webappAudioDir = path.join(webappDir, 'audio');
if (fs.existsSync(webappAudioDir)) {
  for (const entry of fs.readdirSync(webappAudioDir)) {
    if (entry !== 'qiyam_last_third.mp3') {
      fs.rmSync(path.join(webappAudioDir, entry), { recursive: true, force: true });
    }
  }
}

// Verify critical files exist and are non-empty inside android/app/src/main/assets/webapp/
const requiredPaths = [
  'index.html',
  'manifest.json',
  'assets/icons/prayer.png',
  'assets/icons/rafeeq-icon-192.png',
  'assets/icons/rafeeq-icon-512.png',
];

for (const rel of requiredPaths) {
  const full = path.join(webappDir, rel);
  if (!fs.existsSync(full) || fs.statSync(full).size <= 0) {
    console.error(`ERROR: Missing or empty synced web asset: assets/webapp/${rel}`);
    process.exit(1);
  }
}

const bundledAssetsDir = path.join(webappDir, 'assets');
const assetEntries = fs.existsSync(bundledAssetsDir) ? fs.readdirSync(bundledAssetsDir) : [];
const jsCount = assetEntries.filter((f) => f.endsWith('.js')).length;
const cssCount = assetEntries.filter((f) => f.endsWith('.css')).length;
if (jsCount < 1 || cssCount < 1) {
  console.error(`ERROR: Expected >=1 JS and >=1 CSS bundle in assets/webapp/assets/ (got js=${jsCount}, css=${cssCount})`);
  process.exit(1);
}

console.log(
  `Synced dist/ -> android/app/src/main/assets/webapp/ successfully (js=${jsCount}, css=${cssCount}, icons verified).`
);
