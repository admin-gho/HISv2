/**
 * scripts/upload-sftp.js
 *
 * Uploads electron-builder release artifacts to an SFTP server, then
 * registers the new version with the backend API so it appears in the
 * AppVersions table and gets served to clients on their next login.
 *
 * Usage:
 *   BUILD_PLATFORM=win node scripts/upload-sftp.js
 *
 * Requires:
 *   npm install --save-dev ssh2-sftp-client dotenv node-fetch
 *   (skip node-fetch if on Node 18+ and using the global fetch)
 */

require('dotenv').config();
const SftpClient = require('ssh2-sftp-client');
//const fetch = require('node-fetch');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const fetch = (...args) =>
  import('node-fetch').then(({ default: fetch }) => fetch(...args));

//const httpsAgent = new https.Agent({ rejectUnauthorized: true});

const { version } = require('../package.json');

if (version === '0.0.0') {
  console.error(
    'package.json version is 0.0.0 — looks like an unbumped/default version. ' +
    'Bump the version before deploying, refusing to upload.'
  );
  process.exit(1);
}

const PLATFORM = process.env.BUILD_PLATFORM || 'win'; // 'win' | 'mac' | 'linux'
const LOCAL_DIR = path.resolve(__dirname, '..', 'release');
const REMOTE_DIR = `${process.env.SFTP_BASE_PATH}/${PLATFORM}/${version}`;

// Installer + auto-update metadata worth shipping: electron-builder's
// NSIS/DMG/AppImage/deb output, plus latest.yml and .blockmap files.
const EXT_ALLOW = ['.exe', '.dmg', '.AppImage', '.deb', '.yml', '.blockmap'];
const INSTALLER_EXT = ['.exe', '.dmg', '.AppImage', '.deb'];

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function uploadFiles(sftp, files) {
  let manifest = null;

  for (const file of files) {
    const local = path.join(LOCAL_DIR, file);
    const remote = `${REMOTE_DIR}/${file}`;
    const stat = fs.statSync(local);
    console.log(`Uploading ${file} (${(stat.size / 1024 / 1024).toFixed(1)} MB) -> ${remote}`);
    await sftp.put(local, remote);

    if (INSTALLER_EXT.includes(path.extname(file))) {
      manifest = {
        appId: 'PrxHIS',
        platform: PLATFORM,
        version,
        fileName: file,
        sha256: sha256(local),
      };
    }
  }
  
  return manifest;
}

async function registerVersionWithApi(manifest) {

  //need uncomment to write to db 
  if (!process.env.API_BASE_URL || !process.env.API_DEPLOY_TOKEN) {
    console.warn('API_BASE_URL / API_DEPLOY_TOKEN not set — skipping API registration.');
    return;
  }

  const downloadUrl = `${process.env.PUBLIC_DOWNLOAD_BASE}/${PLATFORM}/${version}/${manifest.fileName}`;
  console.log(downloadUrl);
  console.log('In registerVersionWithApi -> api call to update verion info');
  console.log(`${process.env.API_BASE_URL}/version`);

  const res = await fetch(`${process.env.API_BASE_URL}/version`, {
    method: 'POST',
    //agent: httpsAgent,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.API_DEPLOY_TOKEN}`,
    },

     body: JSON.stringify({
      appId: manifest.appId,
      platform: manifest.platform,
      version: manifest.version,
      downloadUrl:downloadUrl,
      src: 'ABBIND',
      sha256: manifest.sha256,
      mandatory: true,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Version API failed: ${res.status} - ${error}`);
  }
  console.log(`Registered version ${manifest.version} for ${manifest.platform} with API.`);
}

async function main() {
  if (!fs.existsSync(LOCAL_DIR)) {
    console.error(`Build output not found: ${LOCAL_DIR}`);
    console.error(
      `Expected electron-builder to write here — check build.directories.output ` +
      `("release") in package.json, and that electron-builder ran first.`
    );
    process.exit(1);
  }

  const files = fs.readdirSync(LOCAL_DIR).filter((f) => EXT_ALLOW.includes(path.extname(f)));

  if (!files.length) {
    console.error(`No release artifacts found in ${LOCAL_DIR} matching: ${EXT_ALLOW.join(', ')}`);
    process.exit(1);
  }

  const required = ['SFTP_HOST', 'SFTP_USER', 'SFTP_BASE_PATH'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing required env vars: ${missing.join(', ')}`);
    process.exit(1);
  }

  if (!process.env.SFTP_KEY_PATH && !process.env.SFTP_PASSWORD) {
    console.error('Set either SFTP_KEY_PATH or SFTP_PASSWORD.');
    process.exit(1);
  }

  const sftp = new SftpClient();

  try {
    const connectOpts = {
      host: process.env.SFTP_HOST,
      port: Number(process.env.SFTP_PORT || 22),
      username: process.env.SFTP_USER,
    };

    // Key auth wins if both are set — see the note in .env.
    if (process.env.SFTP_KEY_PATH) {
      connectOpts.privateKey = fs.readFileSync(process.env.SFTP_KEY_PATH);
      console.log('Authenticating with private key.');
    } else {
      connectOpts.password = process.env.SFTP_PASSWORD;
      console.log('Authenticating with password.');
    }

    await sftp.connect(connectOpts);

    await sftp.mkdir(REMOTE_DIR, true); // recursive, no-op if it already exists

    const manifest = await uploadFiles(sftp, files);

    await sftp.end();

    if (!manifest) {
      console.warn('No installer file matched INSTALLER_EXT — manifest not generated, API not called.');
      return;
    }

    fs.writeFileSync(path.join(LOCAL_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log('Local manifest written:', manifest);

    console.log(`Start - dbupdate`);
    await registerVersionWithApi(manifest);
    console.log(`Done - dbupdate`);

    console.log(`\nDone. ${PLATFORM} v${version} uploaded to ${REMOTE_DIR}`);
  } catch (err) {
    console.error('SFTP upload failed:', err.message);
    try {
      await sftp.end();
    } catch (_) {
      /* already closed */
    }
    process.exit(1);
  }
}

main();