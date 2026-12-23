// =====================================================================
//  Appointments page
//  ---------------------------------------------------------------------
//  Tab 1 "Appointments":
//     left  : <app-appt-calendar> (month counts) + <app-lab-list> (labs)
//     right : <app-appt-list> (List / Calendar of the selected day)
//  Tab 2 "Consultation": <doctor-consultations> for the clicked appointment
//  Blade : <appointment-booking> for "New appointment" / + in a time slot
//  Open an appointment from another page:  AppointmentNav.open(id) + navigate
//
//  Each child component loads its own data:
//     calendar c10 '1',  list c10 '1.1',  labs c10 '1.2'
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';

import { ApptCalendar } from '../appt-calendar/appt-calendar';
import { ApptList } from '../appt-list/appt-list';
import { Appt, ApptStatus, startOfDay } from '../appt-list/appt-list.model';
import { LabItem, LabList } from '../lab-list/lab-list';
import { AppointmentNav } from '../appointment-nav/appointment-nav.service';
import { DoctorConsultations } from '../../appointments/doctor-consultation/doctor-consultation';
import { ApptBooking } from '../../appointments/appointmentbooking/booking';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

// ⚠ Your own components – fix these two paths/class names if they differ in your project:


@Component({
  selector: 'app-appointments',
  imports: [
    GhoIcon, GhoTabs, GhoTab, GhoTabLabel, ApptCalendar, ApptList, LabList, DoctorConsultations,
    ApptBooking
  ],
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Appointments {

  private router = inject(Router);
  private nav = inject(AppointmentNav);

  // child components (for refresh after a booking)
  private readonly cal = viewChild(ApptCalendar);
  private readonly list = viewChild(ApptList);

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  readonly idx = signal(0);                                  // open tab: 0 Appointments, 1 Consultation
  readonly selected = signal(startOfDay(new Date()));        // day shared by calendar and list
  readonly filter = signal<'All' | ApptStatus>('All');       // status chip in the list
  readonly labs = signal<LabItem[]>([]);                     // from <app-lab-list (loaded)>
  readonly appointmentId = signal<string | number | null>(null);   // for the Consultation tab
  readonly isAppointment = signal(false);                    // booking blade open?
  readonly bookingDate = signal<Date | null>(null);          // day/time picked for the new booking
  readonly bookingTime = signal('');

  /** Today at 00:00 – the labs are loaded for today. */
  readonly today = computed(() => startOfDay(new Date()));

  // ---------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------

  /**
   * Another page (e.g. the doctor dashboard) opens an appointment here with
   *   nav.open(id); router.navigate(['/appointments'])
   * This runs when the page is created AND every time nav.open() is called later,
   * so it also works when the page is already open.
   */
  constructor() {
    effect(() => {
      const id = this.nav.openId();
      if (!id) return;
      untracked(() => {
        this.appointmentId.set(id);
        this.idx.set(1);          // Consultation tab
        this.nav.clear();         // used up – the next plain visit starts on the list
      });
    });

    // Older callers that still save sessionStorage 'appointmentId' keep working.
    const saved = sessionStorage.getItem('appointmentId');
    sessionStorage.removeItem('appointmentId');
    if (saved && saved !== 'null' && saved !== 'undefined' && saved !== '0') {
      this.nav.open(saved);
    }
  }

  // ---------------------------------------------------------------
  // Calendar
  // ---------------------------------------------------------------

  /** A day was clicked on the calendar. The list follows [(date)]="selected" by itself. */
  onDateSelected(day: Date) {
    this.filter.set('All');
  }

  // ---------------------------------------------------------------
  // Appointments
  // ---------------------------------------------------------------

  /** Row or calendar tile clicked: open the Consultation tab for it. */
  openAppt(appt: Appt) {
    this.appointmentId.set(appt.Id);
    this.idx.set(1);
  }

  /** "New appointment" (day) or + in a time slot (day + 'HH:mm'): open the booking blade. */
  newAppt(day: Date, time = '') {
    this.bookingDate.set(day);
    this.bookingTime.set(time);
    this.isAppointment.set(true);
  }

  /** Booking blade closed: refresh the list and the month counts (a booking may have been saved). */
  closeBooking() {
    this.isAppointment.set(false);
    this.list()?.reload();
    this.cal()?.loadMonth();
  }

  // ---------------------------------------------------------------
  // Labs
  // ---------------------------------------------------------------

  openLab(lab: LabItem) {
    this.router.navigate(['/laboratory'], { queryParams: { orderId: lab.Id, patientId: lab.patientId } });
  }
}
