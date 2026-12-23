import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface JoiningInfo {
  sessionId: string;
  token: string;
}

@Injectable({
  providedIn: 'root'
})
export class TelemedicineService {

  private readonly http = inject(HttpClient);

  private readonly joinInfoUrl =
    'https://ghoapps.com/api/telemedicine/join-info';

  async getJoiningInfo(
    appointmentId: string | number
  ): Promise<JoiningInfo> {

    const response = await firstValueFrom(
      this.http.post<any>(
        this.joinInfoUrl,
        {
          appointmentId
        }
      )
    );


    return {
      sessionId: response?.SessionId,
      token: response?.Token
    };
  }
}