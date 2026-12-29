import { app, BrowserWindow, ipcMain, dialog, net, protocol } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import * as crypto from 'crypto';
import * as https from 'https';
import { pathToFileURL } from 'url';
import { spawn } from 'child_process';

// `npm run electron:dev` sets this to the running `npm start` server.
const DEV_URL = app.isPackaged ? undefined : process.env['ELECTRON_START_URL'];

// Built app (see "build:electron:app" in package.json).
const APP_DIR = path.join(__dirname, '../dist/electron/browser');

// The app is served from app://his/ rather than file://, so page addresses such as
// /patients also work after a refresh. Must be registered before the app is ready.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

function serveApp(): void {
  protocol.handle('app', (request) => {
    const wanted = path.normalize(path.join(APP_DIR, decodeURIComponent(new URL(request.url).pathname)));
    const inside = wanted.startsWith(APP_DIR + path.sep);
    const isFile = inside && fs.existsSync(wanted) && fs.statSync(wanted).isFile();
    // Page addresses are not files: they get index.html. A missing script or image is a real 404.
    if (!isFile && path.extname(wanted)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(isFile ? wanted : path.join(APP_DIR, 'index.html')).toString());
  });
}

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 1000,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error('PRELOAD FAILED:', preloadPath, error);
  });

  if (DEV_URL) mainWindow.webContents.openDevTools();

  mainWindow.loadURL(DEV_URL ?? 'app://his/');
}

app.whenReady().then(() => {
  serveApp();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ---------------------------------------------------------------------------
// App version / platform — the renderer reads these and sends them with the
// login request so the API can decide updateRequired.
// ---------------------------------------------------------------------------
ipcMain.handle('app:get-version', () => app.getVersion());

ipcMain.handle('app:get-platform', () => {
  if (process.platform === 'win32') return 'win';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
});

// ---------------------------------------------------------------------------
// Force update flow — the renderer calls this when the login response
// contains update.updateRequired === true.
// ---------------------------------------------------------------------------
interface UpdateInfo {
  version: string;
  downloadUrl: string;
  sha256: string;
  mandatory: boolean;
  releaseNotes?: string;
}

ipcMain.handle('force-update', async (event, update: UpdateInfo) => {
  const sender = event.sender;

  try {
    sendProgress(sender, 'downloading', 0);
    const filePath = await downloadToTemp(update.downloadUrl, update.version, (pct) => {
      sendProgress(sender, 'downloading', pct);
    });

    sendProgress(sender, 'verifying', 100);
    const actualHash = sha256File(filePath);
    if (actualHash !== update.sha256.toLowerCase()) {
      fs.unlinkSync(filePath);
      throw new Error(
        `Checksum mismatch. Expected ${update.sha256}, got ${actualHash}. Aborting update.`
      );
    }

    sendProgress(sender, 'installing', 100);

    if (update.mandatory) {
      await runInstallerAndQuit(filePath);
      return { success: true };
    }

    // Optional update: let the user choose when
    const { response } = await dialog.showMessageBox(mainWindow!, {
      type: 'question',
      buttons: ['Install now', 'Later'],
      defaultId: 0,
      message: `Version ${update.version} is available.`,
      detail: update.releaseNotes || '',
    });

    if (response === 0) {
      await runInstallerAndQuit(filePath);
    }
    return { success: true, deferred: response !== 0 };
  } catch (err: any) {
    sendProgress(sender, 'error', 0, err.message);
    throw err;
  }
});

function sendProgress(
  sender: Electron.WebContents,
  stage: 'downloading' | 'verifying' | 'installing' | 'error',
  percent: number,
  message?: string
) {
  sender.send('force-update:progress', { stage, percent, message });
}

// ---------------------------------------------------------------------------
// Download helper — streams the installer to a temp file, reporting progress
// ---------------------------------------------------------------------------
function downloadToTemp(
  url: string,
  version: string,
  onProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const fileName = path.basename(new URL(url).pathname);
    const destPath = path.join(os.tmpdir(), `update-${version}-${fileName}`);
    const fileStream = fs.createWriteStream(destPath);

    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Download failed: HTTP ${res.statusCode}`));
          return;
        }

        const total = parseInt(res.headers['content-length'] || '0', 10);
        let downloaded = 0;

        res.on('data', (chunk) => {
          downloaded += chunk.length;
          if (total > 0) onProgress(Math.round((downloaded / total) * 100));
        });

        res.pipe(fileStream);

        fileStream.on('finish', () => {
          fileStream.close();
          resolve(destPath);
        });
      })
      .on('error', (err) => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
  });
}

function sha256File(filePath: string): string {
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buffer).digest('hex').toLowerCase();
}

// ---------------------------------------------------------------------------
// Installer launch — platform specific. Windows uses NSIS silent install and
// quits immediately. mac/linux installers generally need one user step, so
// those are opened rather than forced silent.
// ---------------------------------------------------------------------------
async function runInstallerAndQuit(filePath: string): Promise<void> {
  const platform = process.platform;

  if (platform === 'win32') {
    // NSIS silent flag. electron-builder's default NSIS config relaunches
    // the app after install unless you set runAfterFinish: false.
    spawn(filePath, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    app.quit();
    return;
  }

  if (platform === 'darwin') {
    // Opens the .dmg in Finder; user completes the drag-to-Applications step.
    spawn('open', [filePath], { detached: true, stdio: 'ignore' }).unref();
    app.quit();
    return;
  }

  // linux: AppImage can be re-launched directly; .deb needs a package manager UI
  if (filePath.endsWith('.AppImage')) {
    fs.chmodSync(filePath, 0o755);
    spawn(filePath, [], { detached: true, stdio: 'ignore' }).unref();
    app.quit();
    return;
  }

  spawn('xdg-open', [filePath], { detached: true, stdio: 'ignore' }).unref();
  app.quit();
}
