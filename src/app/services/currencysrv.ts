import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  constructor(private http: HttpClient) {}

  getUSDtoAED(amount: number, fromcur: string,  tocur:string ) {
    return this.http.get<any>('https://open.er-api.com/v6/latest/'+fromcur)
      .pipe(
        map(res => amount * res.rates[tocur])
      );
  }
}