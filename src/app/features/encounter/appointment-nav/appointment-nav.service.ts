// =====================================================================
//  AppointmentNav – tells the appointments page which appointment to open
//  ---------------------------------------------------------------------
//  Works whether the appointments page is already open or not:
//    caller : this.nav.open(appt.Id); this.router.navigate(['/appointments']);
//    page   : an effect reads openId() and opens the Consultation tab
// =====================================================================

import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AppointmentNav {

  /** Appointment waiting to be opened; null = nothing waiting. */
  readonly openId = signal<string | null>(null);

  /** Ask the appointments page to open this appointment. */
  open(id: string | number) {
    this.openId.set(String(id));
  }

  /** Called by the appointments page once it has opened it. */
  clear() {
    this.openId.set(null);
  }
}
