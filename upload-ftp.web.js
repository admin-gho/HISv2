const SftpClient = require('ssh2-sftp-client');
const path       = require('path');
const fs         = require('fs');

const CONFIG = {
  host:       'access1008107992.webspace-data.io',     
  port:       22,
  protocol: "sftp",
  user:       'acc1015137073',                
  password:   'Pwd4GHOHIS2027!',           
  localDir:   './dist/aabind/browser', 
  remoteDir:  './', 

};

const c = {
  cyan:  (s) => `\x1b[36m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red:   (s) => `\x1b[31m${s}\x1b[0m`,
  gray:  (s) => `\x1b[90m${s}\x1b[0m`,
  yellow:(s) => `\x1b[33m${s}\x1b[0m`,
};

function countFiles(dir) {
  let count = 0;
  try {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      count += item.isDirectory()
        ? countFiles(path.join(dir, item.name))
        : 1;
    }
  } catch {}
  return count;
}

async function mkdirRemote(sftp, remoteDir) {
  const normalized = remoteDir.replace(/\\/g, '/');
  const parts      = normalized.replace(/^\//, '').split('/');
  let   current    = '';

  for (const part of parts) {
    if (!part) continue;
    current += '/' + part;
    try {
      const stat = await sftp.exists(current);
      if (!stat) {
        await sftp.mkdir(current);
        console.log(c.green(`  ✔ mkdir  : ${current}`));
      }
    } catch (err) {
    }
  }
}

async function uploadDir(sftp, localDir, remoteDir, stats) {

  await mkdirRemote(sftp, remoteDir);

  let items;
  try {
    items = fs.readdirSync(localDir, { withFileTypes: true });
  } catch (err) {
    console.error(c.red(`  ✖ Cannot read local dir: ${localDir} — ${err.message}`));
    return;
  }

  for (const item of items) {
    if (!item.isFile()) continue;

    const localFile  = path.join(localDir, item.name);
    const remoteFile = remoteDir + '/' + item.name;

    try {
      await sftp.put(localFile, remoteFile);
      stats.files++;
      process.stdout.write(
        `\r  ${c.cyan('↑')} [${stats.files}/${stats.total}] ${c.gray(item.name.slice(-65))}`
      );
    } catch (err) {
      stats.errors++;
      process.stdout.write('\n');
      console.error(c.red(`  ✖ file   : ${remoteFile}`));
      console.error(c.red(`           ${err.message}`));
    }
  }

  for (const item of items) {
    if (!item.isDirectory()) continue;

    const localSub  = path.join(localDir, item.name);
    const remoteSub = remoteDir + '/' + item.name;

    process.stdout.write('\n');
    console.log(c.cyan(`  📁 ${remoteSub}`));

    stats.dirs++;
    await uploadDir(sftp, localSub, remoteSub, stats);
  }
}

async function main() {
  console.log(c.cyan('\n═══════════════════════════════════════'));
  console.log(c.cyan('  PRX Care — SFTP Upload'));
  console.log(c.cyan('═══════════════════════════════════════\n'));

  const localPath = path.resolve(CONFIG.localDir);

  if (!fs.existsSync(localPath)) {
    console.error(c.red(`✖ Local folder not found:`));
    console.error(c.red(`  ${localPath}`));
    console.error(c.yellow('\n  Run: ng build --configuration production'));
    console.error(c.yellow('  Then check angular.json → outputPath'));
    process.exit(1);
  }

  const total = countFiles(localPath);

  console.log(c.gray(`  Local  : ${localPath}`));
  console.log(c.gray(`  Remote : ${CONFIG.host}:${CONFIG.port}${CONFIG.remoteDir}`));
  console.log(c.gray(`  Files  : ${total}\n`));

  const sftp = new SftpClient('prx-sftp');

  try {
    console.log(c.cyan('► Connecting...'));
    await sftp.connect({
      host:             CONFIG.host,
      port:             CONFIG.port,
      username:         CONFIG.user,
      password:         CONFIG.password,
      readyTimeout:     30000,
      retries:          3,
      retry_factor:     2,
      secure: true,
      retry_minTimeout: 2000,
    });
    console.log(c.green('  ✔ Connected\n'));

    console.log(c.cyan('► Uploading...\n'));

    const stats = { files: 0, dirs: 0, errors: 0, total };
    const start = Date.now();

    await uploadDir(sftp, localPath, CONFIG.remoteDir, stats);

    process.stdout.write('\n');

    const elapsed = ((Date.now() - start) / 1000).toFixed(1);

    console.log(c.green(`\n  ✔ Done!`));
    console.log(c.gray(`  Files    : ${stats.files}`));
    console.log(c.gray(`  Folders  : ${stats.dirs}`));
    console.log(c.gray(`  Errors   : ${stats.errors}`));
    console.log(c.gray(`  Duration : ${elapsed}s`));
    console.log(c.gray(`  Remote   : ${CONFIG.host}${CONFIG.remoteDir}`));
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
