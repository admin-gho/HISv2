/**
 * scripts/afterAllArtifactBuild.js
 *
 * electron-builder hook: runs once, after every artifact for this invocation
 * has been built. electron-builder creates an intermediate "<platform>-unpacked"
 * directory (win-unpacked, mac, linux-unpacked) alongside the installer as
 * part of assembling it — that staging folder can't be skipped (NSIS/DMG/
 * AppImage all pack from it), but nothing needs it to survive past this
 * point, so we remove it here rather than leaving it in release/.
 *
 * Wired in via build.afterAllArtifactBuild in package.json.
 */

const fs = require('fs');
const path = require('path');

const RELEASE_DIR = path.resolve(__dirname, '..', 'release');
const UNPACKED_PATTERN = /(unpacked|^mac$|^mac-arm64$)/i;

module.exports = async function afterAllArtifactBuild(buildResult) {
  if (fs.existsSync(RELEASE_DIR)) {
    for (const entry of fs.readdirSync(RELEASE_DIR, { withFileTypes: true })) {
      if (entry.isDirectory() && UNPACKED_PATTERN.test(entry.name)) {
        const target = path.join(RELEASE_DIR, entry.name);
        console.log(`[afterAllArtifactBuild] removing staging folder: ${target}`);
        fs.rmSync(target, { recursive: true, force: true });
      }
    }
  }

  return []; // nothing extra to add to the publish list
};
