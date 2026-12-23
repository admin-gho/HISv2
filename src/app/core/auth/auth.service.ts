import { inject, Injectable, signal } from '@angular/core';
import { catchError, Observable, of, switchMap, throwError } from 'rxjs';
import { ghoresult, tags } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { Router } from '@angular/router';

export interface UpdateInfo {
  updateRequired: number;
  mandatory?: number;
  version?: string;
  downloadUrl?: string;
  sha256?: string;
  route?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly key = 'prx_auth_token';
  isLoggedIn = signal<boolean>(!!localStorage.getItem(this.key));
  private readonly router = inject(Router);
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  userid: string = '';
  pw: string = '';
  tv: tags[] = [];
  ds: [] = [];
  res: ghoresult = new ghoresult();

  login(userName: string, password: string): Observable<UpdateInfo> {
    if (!userName || !password) {
      return throwError(() => new Error('Username and password are required.'));
    }
    this.isLoggedIn.set(false);
    localStorage.clear();
    sessionStorage.clear();
    this.srv.setsession('n', '');
    this.srv.setsession('t', '');
    this.srv.setsession('id', '');
    this.srv.setsession('ini', '');
    this.srv.setsession('r', '');

    this.tv = [];
    this.tv.push({ T: 'dk1', V: userName });
    this.tv.push({ T: 'dk2', V: password });
    this.tv.push({ T: 'c10', V: '1' });

    return this.srv.getdata('cred', this.tv).pipe(
      switchMap((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = [];
          const row = r.Data[0][0];

          this.srv.setsession('t', row['t']);
          this.srv.setsession('n', row['n']);
          this.srv.setsession('s', row['whatsapp']);
          this.srv.setsession('tenantId', String(row['tenantId'] ?? ''));
          this.srv.setsession('tenantName', row['tenantName'] ?? '');
          this.srv.setsession('logoUrl', row['logoUrl'] ?? '');
          const role = String(row['role'] ?? '').trim().toUpperCase();
          const employeeId = String(row['employeeId'])
          localStorage.setItem('prx_auth_token', 'demo-token');
          localStorage.setItem('t', row['t']);
          this.srv.setsession('r', row['r']);
          this.srv.setsession('rol', role);
          
          this.srv.loginStamp.update(value => value + 1);
          this.isLoggedIn.set(true);

          if (r.Data.length > 1) {
            const uprow = r.Data[1][0];
            const update: UpdateInfo = {
              updateRequired: uprow['updateRequired'],
              mandatory: uprow['mandatory'],
              version: uprow['latestVersion'],
              downloadUrl: uprow['downloadUrl'],
              sha256: uprow['sha256'],
              route: "/" + row['r']
            };
            return of(update);
          }
          else {
            this.router.navigateByUrl(row['r']);
          }

        }

        this.srv.openDialog('Login', 'w', r.Info);
        this.isLoggedIn.set(false);
        return throwError(() => new Error(r.Info ?? 'Login failed.'));
      }),
      catchError((err) => throwError(() => err))
    );
  }



  logout(): void {
    this.isLoggedIn.set(false);
    sessionStorage.removeItem(this.key);
    localStorage.clear();
    localStorage.clear();
    sessionStorage.clear();
    this.isLoggedIn.set(false);
  }
  token(): string | null {
    return sessionStorage.getItem(this.key);
  }
}
