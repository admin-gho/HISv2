/**
 * scripts/clean-release.js
 *
 * Empties the release/ folder before a build. Run automatically as the
 * "preelectron:build" script (npm's pre<script> convention), so it always
 * fires before electron-builder runs.
 *
 * Needed because release/ output is flat (no per-version subfolder) — any
 * artifact from a previous version left in place would sit alongside the
 * new one and could confuse upload-sftp.js's file matching.
 */

const fs = require('fs');
const path = require('path');

const RELEASE_DIR = path.resolve(__dirname, '..', 'release');

console.log(RELEASE_DIR);
if (!RELEASE_DIR || RELEASE_DIR === '/' || RELEASE_DIR.length < 5) {
  throw new Error(`Invalid RELEASE_DIR: ${RELEASE_DIR}`);
}

console.log(`Clearing ${RELEASE_DIR}`);

fs.rmSync(RELEASE_DIR, {
  recursive: true,
  force: true
});

fs.mkdirSync(RELEASE_DIR, {
  recursive: true
});
