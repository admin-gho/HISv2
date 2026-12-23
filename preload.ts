import { contextBridge, ipcRenderer } from 'electron';

// Keep these in sync with src/electron.d.ts (the Angular-side declaration)
// and with the IPC handlers registered in main.ts. This file runs in a
// separate context/build from the Angular app, so the types are duplicated
// here rather than imported — if you change one side, update the other.

export interface UpdateInfo {
  version: string;
  downloadUrl: string;
  sha256: string;
  mandatory: boolean;
  releaseNotes?: string;
}

export interface UpdateProgress {
  stage: 'downloading' | 'verifying' | 'installing' | 'error';
  percent: number;
  message?: string;
}

export interface ForceUpdateResult {
  success: boolean;
  deferred?: boolean;
}

contextBridge.exposeInMainWorld('electronAPI', {
  getVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version'),

  getPlatform: (): Promise<'win' | 'mac' | 'linux'> => ipcRenderer.invoke('app:get-platform'),

  forceUpdate: (update: UpdateInfo): Promise<ForceUpdateResult> =>
    ipcRenderer.invoke('force-update', update),

  onUpdateProgress: (callback: (data: UpdateProgress) => void): void => {
    ipcRenderer.on('force-update:progress', (_event, data: UpdateProgress) => callback(data));
  },
});

// --- Angular usage (login.component.ts, update-button.component.ts, etc.) ---
//
// Declared globally in src/electron.d.ts so no `as any` casts are needed:
//
//   const version  = await window.electronAPI.getVersion();
//   const platform = await window.electronAPI.getPlatform();
//
//   window.electronAPI.onUpdateProgress(p => { this.stage = p.stage; this.percent = p.percent; });
//   await window.electronAPI.forceUpdate({ version, downloadUrl, sha256, mandatory });




/* import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {

  getAppVersion: () =>
    ipcRenderer.invoke('app:get-version'),

  getPlatform: () =>
    ipcRenderer.invoke('app:get-platform'),

  forceUpdate: (update: any) =>
    ipcRenderer.invoke('force-update', update),

  onUpdateProgress: (callback: (data: any) => void) => {
    ipcRenderer.on('force-update:progress', (_event, data) => {
      callback(data);
    });
  }

}); */