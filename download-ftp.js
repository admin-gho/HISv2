// download-ftp.js
const SftpClient = require('ssh2-sftp-client');
const path       = require('path');
const fs         = require('fs');

const CONFIG = {
  host:       'access1008107992.webspace-data.io',
  port:       22,
  user:       'acc2032882235',
  password:   'Abbindsync!',
  localDir:   './release/downloaded',  // where files land locally
  remoteDir:  './release',             // remote folder to pull from
};

// ── Console colours ───────────────────────────────────────────
const c = {
  cyan:  (s) => `\x1b[36m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red:   (s) => `\x1b[31m${s}\x1b[0m`,
  gray:  (s) => `\x1b[90m${s}\x1b[0m`,
  yellow:(s) => `\x1b[33m${s}\x1b[0m`,
};

// ── Count all remote files recursively ────────────────────────
async function countRemoteFiles(sftp, remoteDir) {
  let count = 0;
  let list;
  try {
    list = await sftp.list(remoteDir);
  } catch {
    return 0;
  }

  for (const item of list) {
    if (item.type === 'd') {
      count += await countRemoteFiles(sftp, remoteDir + '/' + item.name);
    } else if (item.type === '-') {
      count += 1;
    }
  }
  return count;
}

// ── Create local directory (recursive, no error if it exists) ─
function mkdirLocal(localDir) {
  fs.mkdirSync(localDir, { recursive: true });
}

// ── Recursively download a remote directory to local ──────────
async function downloadDir(sftp, remoteDir, localDir, stats) {

  // 1 — ensure local directory exists
  mkdirLocal(localDir);

  let items;
  try {
    items = await sftp.list(remoteDir);
  } catch (err) {
    console.error(c.red(`  ✖ Cannot read remote dir: ${remoteDir} — ${err.message}`));
    return;
  }

  // 2 — download all files in current directory
  for (const item of items) {
    if (item.type !== '-') continue; // '-' = file, 'd' = directory, 'l' = symlink

    const remoteFile = remoteDir + '/' + item.name;
    const localFile   = path.join(localDir, item.name);

    try {
      await sftp.get(remoteFile, localFile);
      stats.files++;
      process.stdout.write(
        `\r  ${c.cyan('↓')} [${stats.files}/${stats.total}] ${c.gray(item.name.slice(-65))}`
      );
    } catch (err) {
      stats.errors++;
      process.stdout.write('\n');
      console.error(c.red(`  ✖ file   : ${remoteFile}`));
      console.error(c.red(`           ${err.message}`));
    }
  }

  // 3 — recurse into each subdirectory
  for (const item of items) {
    if (item.type !== 'd') continue;

    const remoteSub = remoteDir + '/' + item.name;
    const localSub   = path.join(localDir, item.name);

    process.stdout.write('\n');
    console.log(c.cyan(`  📁 ${remoteSub}`));

    stats.dirs++;
    await downloadDir(sftp, remoteSub, localSub, stats);
  }
}

// ── Main ──────────────────────────────────────────────────────
async function main() {
  console.log(c.cyan('\n═══════════════════════════════════════'));
  console.log(c.cyan('  PRX Care — SFTP Download'));
  console.log(c.cyan('═══════════════════════════════════════\n'));

  const localPath = path.resolve(CONFIG.localDir);

  console.log(c.gray(`  Remote : ${CONFIG.host}:${CONFIG.port}${CONFIG.remoteDir}`));
  console.log(c.gray(`  Local  : ${localPath}\n`));

  const sftp = new SftpClient('prx-sftp');

  try {
    // ── Connect ───────────────────────────────────────────────
    console.log(c.cyan('► Connecting...'));
    await sftp.connect({
      host:             CONFIG.host,
      port:             CONFIG.port,
      username:         CONFIG.user,
      password:         CONFIG.password,
      readyTimeout:     30000,
      retries:          3,
      retry_factor:     2,
      retry_minTimeout: 2000,
    });
    console.log(c.green('  ✔ Connected\n'));

    // ── Guard: remote folder must exist ─────────────────────────
    const remoteExists = await sftp.exists(CONFIG.remoteDir);
    if (!remoteExists) {
      console.error(c.red(`✖ Remote folder not found: ${CONFIG.remoteDir}`));
      process.exit(1);
    }

    // ── Count files first for progress display ──────────────────
    console.log(c.cyan('► Scanning remote folder...'));
    const total = await countRemoteFiles(sftp, CONFIG.remoteDir);
    console.log(c.gray(`  Files  : ${total}\n`));

    // ── Download ──────────────────────────────────────────────
    console.log(c.cyan('► Downloading...\n'));

    const stats = { files: 0, dirs: 0, errors: 0, total };
    const start = Date.now();

    mkdirLocal(localPath);
    await downloadDir(sftp, CONFIG.remoteDir, localPath, stats);

    process.stdout.write('\n');

    const elapsed = ((Date.now() - start) / 1000).toFixed(1);

    console.log(c.green(`\n  ✔ Done!`));
    console.log(c.gray(`  Files    : ${stats.files}`));
    console.log(c.gray(`  Folders  : ${stats.dirs}`));
    console.log(c.gray(`  Errors   : ${stats.errors}`));
    console.log(c.gray(`  Duration : ${elapsed}s`));
    console.log(c.gray(`  Local    : ${localPath}`));
    console.log(c.cyan('\n═══════════════════════════════════════\n'));

  } catch (err) {
    process.stdout.write('\n');
    console.error(c.red(`\n✖ SFTP error: ${err.message}\n`));

    if (err.message.includes('Authentication'))
      console.error(c.yellow('  → Wrong username or password'));
    else if (err.message.includes('ECONNREFUSED'))
      console.error(c.yellow('  → Port blocked — check SFTP port in hosting panel'));
    else if (err.message.includes('ETIMEDOUT'))
      console.error(c.yellow('  → Connection timed out — check hostname'));
    else if (err.message.includes('FIN'))
      console.error(c.yellow('  → Server closed connection — try port 22'));

    process.exit(1);

  } finally {
    try { await sftp.end(); } catch {}
  }
}

main();
