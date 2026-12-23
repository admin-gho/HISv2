import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SftpService, SftpEntry, SftpConnection } from './sftp.service';
import { saveAs } from 'file-saver';
import { GhoIcon } from '../core/controls/ui/icon';
import { GhoSpinner } from '../core/controls/ui/spinner'; // npm install file-saver @types/file-saver

@Component({
  selector: 'app-sftp-browser',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, GhoSpinner],
  templateUrl: './sftp-browser.component.html',
  styleUrls: ['./sftp-browser.component.css']
})
export class SftpBrowserComponent {

  // Connection form fields
  connection: SftpConnection = {
   /*  host: 'access1008107992.webspace-data.io',
    port: 22,
    username: 'acc1015137073',
    password: 'GhoHis2026!',
    remoteFolder: '/' */

    host: 'access1008107992.webspace-data.io',
    port: 22,
    username: 'acc2032882235',
    password: 'Abbindsync!',
    remoteFolder: '/releases/' 


  };


/*     [string]$FtpHost     = "access1008107992.webspace-data.io",      # ← change
  [int]   $FtpPort     = 22,
  [string]$FtpUser     = "acc2032882235",                  
  [string]$FtpPass     = "Abbindsync!",              
  [string]$FtpPath     = "/releases/",                # remote folder
  [string]$LocalBuild  = ".\PrxRelease",                 # electron-builder output
  [string]$AppName     = "PRXCare",                   # must match productName in package.json
  [switch]$SkipBuild */


  showPassword = false;
  connected = false;

  currentPath = '/';
  breadcrumbs: string[] = ['/'];
  entries: SftpEntry[] = [];
  selected = new Set<string>();
  loading = false;
  error: string | null = null;

  constructor(private sftp: SftpService) {}

  connect(): void {
    if (!this.connection.host || !this.connection.username) {
      this.error = 'Server name and username are required.';
      return;
    }
    this.connected = true;
    this.load(this.connection.remoteFolder || '/');
  }

  disconnect(): void {
    this.connected = false;
    this.entries = [];
    this.selected.clear();
    this.connection.password = '';
    this.error = null;
  }

  load(path: string): void {
    this.loading = true;
    this.error = null;
    this.selected.clear();

    this.sftp.list(this.connection, path).subscribe({
      next: (entries) => {
        // folders first, then files, both alphabetical
        this.entries = entries.sort((a, b) => {
          if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        this.currentPath = path;
        this.rebuildBreadcrumbs(path);
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Could not load folder. Check the server details and try again.';
        this.loading = false;
      }
    });
  }

  rebuildBreadcrumbs(path: string): void {
    const parts = path.split('/').filter(p => p.length);
    const crumbs = ['/'];
    let acc = '';
    for (const part of parts) {
      acc += '/' + part;
      crumbs.push(acc);
    }
    this.breadcrumbs = crumbs;
  }

  crumbLabel(crumb: string): string {
    if (crumb === '/') return 'Root';
    const parts = crumb.split('/');
    return parts[parts.length - 1];
  }

  open(entry: SftpEntry): void {
    if (entry.type === 'dir') {
      this.load(entry.path);
    }
  }

  goUp(): void {
    if (this.currentPath === '/') return;
    const parts = this.currentPath.split('/').filter(p => p.length);
    parts.pop();
    const parent = parts.length ? '/' + parts.join('/') : '/';
    this.load(parent);
  }

  toggleSelect(entry: SftpEntry, event: Event): void {
    event.stopPropagation();
    if (this.selected.has(entry.path)) {
      this.selected.delete(entry.path);
    } else {
      this.selected.add(entry.path);
    }
  }

  isSelected(entry: SftpEntry): boolean {
    return this.selected.has(entry.path);
  }

  get hasSelection(): boolean {
    return this.selected.size > 0;
  }

  /** Download the current folder (no selection) as a zip. */
  downloadCurrentFolder(): void {
    this.runDownload(
      this.sftp.downloadFolder(this.connection, this.currentPath),
      this.folderNameFromPath(this.currentPath) + '.zip'
    );
  }

  /** Download whatever is checked — mixed files and folders. */
  downloadSelected(): void {
    const paths = Array.from(this.selected);
    for (const path of paths) {
      const entry = this.entries.find(e => e.path === path);
      if (!entry) continue;

      if (entry.type === 'file') {
        this.runDownload(this.sftp.downloadFile(this.connection, entry.path), entry.name);
      } else {
        this.runDownload(this.sftp.downloadFolder(this.connection, entry.path), entry.name + '.zip');
      }
    }
  }

  private runDownload(obs: import('rxjs').Observable<Blob>, filename: string): void {
    this.loading = true;
    obs.subscribe({
      next: (blob) => {
        saveAs(blob, filename);
        this.loading = false;
      },
      error: (err) => {
        this.error = `Could not download "${filename}".`;
        this.loading = false;
      }
    });
  }

  private folderNameFromPath(path: string): string {
    const parts = path.split('/').filter(p => p.length);
    return parts.length ? parts[parts.length - 1] : 'root';
  }

  formatSize(bytes?: number): string {
    if (bytes == null) return '';
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let val = bytes / 1024;
    let i = 0;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(1)} ${units[i]}`;
  }
}
