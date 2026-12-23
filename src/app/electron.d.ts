import { ElectronAPI } from './app/electron';

export {};

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export interface UpdateInfo {
  version: string;
  downloadUrl: string;
  sha256: string;
  mandatory: boolean;
  releaseNotes?: string;
}

export interface UpdateProgress {
  stage:
    | 'downloading'
    | 'verifying'
    | 'installing'
    | 'error';

  percent: number;
  message?: string;
}

export interface ElectronAPI {

  getAppVersion(): Promise<string>;

  getPlatform(): Promise<string>;

  forceUpdate(
    update: UpdateInfo
  ): Promise<any>;

  onUpdateProgress(
    callback: (
      data: UpdateProgress
    ) => void
  ): () => void;
}