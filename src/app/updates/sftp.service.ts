import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SftpEntry {
  name: string;
  path: string;      // full remote path
  type: 'dir' | 'file';
  size?: number;      // bytes, files only
  modified?: string;  // ISO date string
}

export interface SftpConnection {
  host: string;
  port?: number;      // defaults to 22 on the backend if omitted
  username: string;
  password: string;
  remoteFolder: string; // starting/root folder on the server
}

@Injectable({ providedIn: 'root' })
export class SftpService {

  // Adjust to match your backend's base URL
  private baseUrl = '/api/sftp';

  constructor(private http: HttpClient) {}

  /**
   * List contents of a remote directory.
   * Connection details are sent in the request body (POST) rather than the
   * URL, so the password never ends up in a query string, browser history,
   * or server access logs.
   */
  list(connection: SftpConnection, path: string): Observable<SftpEntry[]> {
    return this.http.post<SftpEntry[]>(`${this.baseUrl}/list`, {
      connection,
      path
    });
  }

  /** Download a single file. Backend should stream the file back as a blob. */
  downloadFile(connection: SftpConnection, path: string): Observable<Blob> {
    return this.http.post(`${this.baseUrl}/download`,
      { connection, path },
      { responseType: 'blob' }
    );
  }

  /**
   * Download an entire folder. Backend should zip the folder server-side
   * and stream the archive back as a blob.
   */
  downloadFolder(connection: SftpConnection, path: string): Observable<Blob> {
    return this.http.post(`${this.baseUrl}/download-folder`,
      { connection, path },
      { responseType: 'blob' }
    );
  }
}
