#!/usr/bin/env node
/* eslint-env node */

/*
 * Seeds electron-builder's winCodeSign cache, minus the macOS symlinks.
 *
 * electron-builder runs rcedit (via app-builder.exe) to stamp the icon and
 * version info into Ruzivoflow.exe. rcedit lives inside winCodeSign-2.6.0.7z,
 * whose darwin/10.12/lib/*.dylib entries are symlinks. 7-Zip cannot create
 * those without SeCreateSymbolicLinkPrivilege, so on a stock Windows account
 * (no Developer Mode, not elevated) extraction fails and the whole build dies:
 *
 *   ERROR: Cannot create symbolic link : A required privilege is not held ...
 *   Error: app-builder.exe process failed ERR_ELECTRON_BUILDER_CANNOT_EXECUTE
 *
 * See electron-builder issue #8149. Nothing on Windows needs the darwin/
 * folder, so we extract the archive ourselves with `-xr!darwin` into the exact
 * directory app-builder looks in, and it skips the download entirely.
 *
 * Idempotent: does nothing when the cache is already populated, and never
 * fails the build — if seeding does not work, electron-builder just falls back
 * to its own (possibly failing) download and reports that itself.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { spawnSync } = require('child_process');

const VERSION = '2.6.0';
const ARCHIVE = `winCodeSign-${VERSION}.7z`;
const URL = `https://github.com/electron-userland/electron-builder-binaries/releases/download/winCodeSign-${VERSION}/${ARCHIVE}`;

// Mirrors binDownload.js -> getCacheDirectory()
function cacheRoot() {
  const override = process.env.ELECTRON_BUILDER_CACHE && process.env.ELECTRON_BUILDER_CACHE.trim();
  if (override) return override;

  const localAppData = process.env.LOCALAPPDATA && process.env.LOCALAPPDATA.trim();
  if (!localAppData) return path.join(os.tmpdir(), 'electron-builder-cache');

  return path.join(localAppData, 'electron-builder', 'Cache');
}

function download(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) {
      reject(new Error('too many redirects'));
      return;
    }

    https.get(url, { headers: { 'User-Agent': 'ruzivoflow-build' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        resolve(download(res.headers.location, dest, redirects + 1));
        return;
      }

      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        return;
      }

      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
      file.on('error', reject);
    }).on('error', reject);
  });
}

async function main() {
  if (process.platform !== 'win32') return;

  // app-builder derives this from `download-artifact --name winCodeSign`:
  // <cache>/winCodeSign/winCodeSign-<version>. It treats the directory
  // existing as "already cached", so the name has to match exactly.
  const dest = path.join(cacheRoot(), 'winCodeSign', `winCodeSign-${VERSION}`);

  if (fs.existsSync(path.join(dest, 'rcedit-x64.exe'))) return;

  const sevenZip = path.join(__dirname, '..', 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe');
  if (!fs.existsSync(sevenZip)) {
    console.warn('[seed-wincodesign] 7za.exe not found, leaving the cache to electron-builder');
    return;
  }

  const tmp = path.join(os.tmpdir(), ARCHIVE);

  console.log(`[seed-wincodesign] seeding ${dest}`);
  await download(URL, tmp);

  fs.mkdirSync(dest, { recursive: true });

  // -xr!darwin drops the macOS tree, which is the only part with symlinks.
  const result = spawnSync(sevenZip, ['x', '-bd', '-y', tmp, `-o${dest}`, '-xr!darwin'], { stdio: 'ignore' });

  fs.rmSync(tmp, { force: true });

  if (result.status !== 0 || !fs.existsSync(path.join(dest, 'rcedit-x64.exe'))) {
    fs.rmSync(dest, { recursive: true, force: true });
    console.warn('[seed-wincodesign] extraction failed, leaving the cache to electron-builder');
    return;
  }

  console.log('[seed-wincodesign] done');
}

main().catch((err) => {
  console.warn(`[seed-wincodesign] skipped: ${err.message}`);
});
