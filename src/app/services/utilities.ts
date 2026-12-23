import { ChangeDetectorRef, inject, Injectable } from '@angular/core';
import { tags, ghoresult } from '../model/ghomodel';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable } from 'rxjs';
import { GHOService } from './ghosrvs';
import { ghoToast } from '../core/controls/ui/toast';

@Injectable({ providedIn: 'root' })
export class GHOUtitity {
  http = inject(HttpClient);
  tkn: string = '';
  srv = inject(GHOService);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  async list(dk1: string, tag: string, c1: string): Promise<Observable<any[]>> {
    let d = [];
    this.tv = [];
    this.tv.push({ T: 'dk1', V: dk1 });
    this.tv.push({ T: 'c1', V: c1 });
    this.tv.push({ T: 'c9', V: tag });
    this.tv.push({ T: 'c10', V: '1' });
    return this.srv.getdata('dwops', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog('Error', 'e', this.res.Info);
        throw err;
      }),
      map((r) => {
        return r.Status == 1 ? r.Data : [];
      }),
    );
  }

  edit(dk1: string, tag: string): Observable<any> {
    let d = [];
    this.tv = [];
    this.tv.push({ T: 'dk1', V: dk1 });
    this.tv.push({ T: 'c9', V: tag });
    this.tv.push({ T: 'c10', V: '2' });
    return this.srv.getdata('dwops', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog('Error', 'e', this.res.Info);
        throw err;
      }),
      map((r) => {
        r.Data[0].forEach((f) => {
          f['v'] = f['d'];
        });
        return r.Status == 1 ? r.Data : [];
      }),
    );
  }

  view(dk1: string, tag: string, v: string = '0'): Observable<any> {
    let d = [];
    this.tv = [];
    this.tv.push({ T: 'dk1', V: dk1 });
    this.tv.push({ T: 'dk2', V: v });
    this.tv.push({ T: 'c9', V: tag });
    this.tv.push({ T: 'c10', V: '3' });
    return this.srv.getdata('dwops', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog('Error', 'e', this.res.Info);
        throw err;
      }),
      map((r) => {
        return r.Status == 1 ? r.Data : [];
      }),
    );
  }

  del(dk1: string, tag: string): Observable<any> {
    let d = [];
    this.tv = [];
    this.tv.push({ T: 'dk1', V: dk1 });
    this.tv.push({ T: 'c9', V: tag });
    this.tv.push({ T: 'c10', V: '5' });
    return this.srv.getdata('dwops', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog('Error', 'e', this.res.Info);
        throw err;
      }),
      map((r) => {
        this.snakwarning(r.Info);
        return r.Status == 1 ? r : [];
      }),
    );
  }

  snaksucess(msg: string) {
    ghoToast(msg, 'success');
  }

  snakwarning(msg: string) {
    ghoToast(msg, 'warning');
  }

  parseCompactDateTime(value: string): Date {
    const year = Number(value.substring(0, 4));
    const month = Number(value.substring(4, 6)) - 1; // JS months are 0-indexed
    const day = Number(value.substring(6, 8));
    const hour = Number(value.substring(8, 10));
    const minute = Number(value.substring(10, 12));
    return new Date(year, month, day, hour, minute);
  }
}
