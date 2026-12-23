import { inject, Injectable, signal } from '@angular/core';
import { ghoiin, tags, ghoresult } from '../model/ghomodel';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { SessionService } from './SessionService';
import { catchError, firstValueFrom, map, Observable, of } from 'rxjs';
import { GhoMessageBox } from '../core/controls/reusable-dialog/message-box';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { RouteNameService } from './routename';

interface ApiResponse {
  Url?: string;
  data?: any;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root',
})
export class GHOService {
  http = inject(HttpClient);
  private messageBox = inject(GhoMessageBox);
  private routeSvc = inject(RouteNameService);
  // or in a template: {{ routeSvc.routeName() }}
  tkn: string = '';
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  url: string = environment.apiUrl;

  MONTHS = [
    { id: 1, name: 'January' },
    { id: 2, name: 'February' },
    { id: 3, name: 'March' },
    { id: 4, name: 'April' },
    { id: 5, name: 'May' },
    { id: 6, name: 'June' },
    { id: 7, name: 'July' },
    { id: 8, name: 'August' },
    { id: 9, name: 'September' },
    { id: 10, name: 'October' },
    { id: 11, name: 'November' },
    { id: 12, name: 'December' },
  ];

  constructor(private ss: SessionService, public rt: Router) { }

  readonly loginStamp = signal(0);
  saveSession(T: string, V: string) {
    this.ss.set(T, V);
  }

  refreshUser(): void {
    this.loginStamp.update(n => n + 1);
  }

  role = (sessionStorage.getItem('rol') ?? '')
    .replaceAll('"', '')
    .trim()
    .toUpperCase();

   home = (sessionStorage.getItem('r') ?? '')
    .replaceAll('"', '')
    .trim();

    


  getsession(tag: string): string {
    try {
      const val = this.ss.get(tag) as string;
      if (val === undefined || val === null) {
        this.ss.set(tag, '');
        return '';
      }
      return val;
    } catch (error) {
    }
    return '';
  }

  setsession(T: string, V: string) {
    this.ss.set(T, V);
  }

  clearsession() {
    this.ss.remove('t');
    this.ss.remove('id');
    this.ss.remove('sprt');
    this.ss.remove('country');
    this.rt.navigate(['/auth']);
  }

  getdata(a: string, ts: tags[]) {

    const token = (this.getsession('t') ?? '').trim();

    if (!token && a.trim().toLowerCase() !== 'cred') {
      console.warn(`API call blocked: Token unavailable. Action: ${a}`);
      return of(new ghoresult());
    }

    let src = this.shortenUserAgent(navigator.userAgent);
    let lts = new Date();

    this.tkn = token;

    let rt = this.routeSvc.getRouteName();
    ts.push({ T: 'c20', V: rt });

    let gh: ghoiin = {
      Token: this.tkn,
      Action: a,
      Lts: lts.toString(),
      BrowseInfo: '',
      Mode: 'WEB-HIS',
      Tags: ts,
    };

    let headerOptions = new HttpHeaders({
      'Content-Type': 'application/JSON',
      'Cache-Control': 'no-cache',
      'Authorization': '',
    });

    let requestOptions = { headers: headerOptions };

    return this.http.post<ghoresult>(this.url, gh, requestOptions);
  }

  openDialog(t: string, ty: string, m: string) {
    if (ty === 's') { ty = 'success'; }
    if (ty === 'w') { ty = 'warning'; }
    if (ty === 'e') { ty = 'error'; }
    this.messageBox.show({ title: t, type: ty as any, message: m ?? '', html: true });
  }

  shortenUserAgent(ua: string): string {
    let browser = 'Unknown';
    let version = '';

    if (/Edg\//.test(ua)) {
      browser = 'Edge';
      version = ua.match(/Edg\/([\d.]+)/)?.[1] ?? '';
    } else if (/OPR\//.test(ua)) {
      browser = 'Opera';
      version = ua.match(/OPR\/([\d.]+)/)?.[1] ?? '';
    } else if (/Chrome\//.test(ua)) {
      browser = 'Chrome';
      version = ua.match(/Chrome\/([\d.]+)/)?.[1] ?? '';
    } else if (/Firefox\//.test(ua)) {
      browser = 'Firefox';
      version = ua.match(/Firefox\/([\d.]+)/)?.[1] ?? '';
    } else if (/Version\/.*Safari\//.test(ua)) {
      browser = 'Safari';
      version = ua.match(/Version\/([\d.]+)/)?.[1] ?? '';
    }
    const majorVersion = version.split('.')[0];
    let os = 'Unknown OS';
    if (/Windows NT 10.0/.test(ua)) os = 'Windows 10/11';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Mac OS X/.test(ua)) os = 'macOS';
    else if (/Android/.test(ua)) os = 'Android';
    else if (/iPhone|iPad/.test(ua)) os = 'iOS';
    else if (/Linux/.test(ua)) os = 'Linux';
    return `${browser} ${majorVersion} · ${os}`;
  }

  splitstr(s: string) {
    return s.split(',');
  }

  getCountryName(): Observable<string> {
    return this.http.get<any>('https://ipapi.co/json/').pipe(
      catchError(() => this.http.get('https://ipwho.is/')),
      map((res) => res.country_name)
    );
  }

  getRates(base: string = 'USD'): Observable<any> {
    return this.http.get<any>('https://open.er-api.com/v6/latest/' + base);
  }

  async currencyconvert(from: string, to: string, amount: number): Promise<Observable<number>> {
    return this.getRates(from).pipe(
      map((res) => {
        const rate = res.rates[to];
        return Number((amount * rate).toFixed(0));
      })
    );
  }

  getCurrentTimeAndCountry(): Observable<any> {
    return this.http.get<any>('https://worldtimeapi.org/api/ip').pipe(
      map((res) => ({
        datetime: res.datetime,
        timezone: res.timezone,
        country: this.extractCountry(res.timezone),
      }))
    );
  }

  private extractCountry(timezone: string): string {
    return timezone.split('/')[0];
  }

  openmsg(title: string, txt: string): void {
    this.messageBox.show({ title, type: 'info', message: txt ?? '', html: true });
  }

  help(tag: string) {
    this.getdata('help', [{ T: 'dk1', V: tag }]).subscribe((r) => {
      if (r.Status == 1) this.openmsg(r.Data[0]?.[0]?.['t'] ?? '', r.Data[0]?.[0]?.['m'] ?? '');
    });
  }

  navigate(v: string) {
    this.rt.navigate([v]);
  }

  logout() {
    // this.setsession('revid', '0');
    // this.setsession('tkn', '');
    // this.navigate('/login');
  }

  validstr(s: string) {
    if (s == undefined || s == null || s.trim() == '') return false;
    else return true;
  }

  validnum(s: number) {
    if (s == undefined || s == null || s === 0) return false;
    else return true;
  }

  validemail(email: string): boolean {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }

  awsfileuploadinfo(id: string, typ: string): Observable<ApiResponse> {
    return this.http.get<ApiResponse>(
      `https://ghoapps.com/api/file/upload-url?filename=${encodeURIComponent(id)}&filetype=${encodeURIComponent(typ)}`
    );
  }

  uploadFile(file: File, uploadUrl: string): Promise<boolean> {
    return fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type
      },
      body: file
    }).then(r => r.ok);
  }
  toJson(value: any): any {
    if (value == null) return null;
    if (typeof value === 'object' && !Array.isArray(value)) {
      const keys = Object.keys(value);
      if (keys.length === 1 && typeof value[keys[0]] === 'string') value = value[keys[0]];
    }
    while (typeof value === 'string') {
      try { value = JSON.parse(value); } catch { return null; }
    }
    return value;
  }

}