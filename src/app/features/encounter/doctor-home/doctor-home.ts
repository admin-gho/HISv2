import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { ApptCalendar } from '../appt-calendar/appt-calendar';
import { ApptList } from '../appt-list/appt-list';
import { LabItem, LabList } from '../lab-list/lab-list';
import { AppointmentNav } from '../appointment-nav/appointment-nav.service';
import {
  Appt, ApptStatus, DayStats,
  findNextUp, findRows, hhmm, mdy, num, sameDay, sortByTime, startOfDay, toAppt,
} from './doctor-home.model';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** One tile at the top. */
interface Tile {
  key: string;
  label: string;
  icon: string;
  value: number | null;   // null shows "—"
  sub: string;            // small text under the number
  tone: string;           // colour -> css class "tone-<name>"
  route?: string;         // click opens this page
  filter?: ApptStatus;    // click filters today's list
}

const ROUTES: Record<string, string> = {
  appointments: '/appointments',
  labs: '/laboratory',
  ipd: '/inpatients',
};

@Component({
  selector: 'app-doctor-home',
  imports: [DatePipe, GhoIcon, ApptCalendar, ApptList, LabList],
  templateUrl: './doctor-home.html',
  styleUrl: './doctor-home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorHome implements OnInit {

  private srv = inject(GHOService);   // API
  private router = inject(Router);    // page navigation
  private nav = inject(AppointmentNav);   // tells the appointments page what to open

  /** Doctor name for the greeting:  <app-doctor-home doctorName="Nair" /> */
  readonly doctorName = input('');


  readonly now = signal(new Date());                     // current time
  readonly selected = signal(startOfDay(new Date()));    // day picked on the calendar

  readonly todayStats = signal<DayStats>({});            // numbers for the tiles
  readonly todayAppts = signal<Appt[]>([]);              // today's appointments (tiles)
  readonly labs = signal<LabItem[]>([]);                 // from <app-lab-list (loaded)>, for the Labs tile

  readonly filter = signal<'All' | ApptStatus>('All');   // status chip in the list (set by tiles)
  readonly loading = signal(false);
  readonly error = signal('');

  // ===============================================================
  // Header
  // ===============================================================
  readonly today = computed(() => startOfDay(this.now()));
  readonly isToday = computed(() => sameDay(this.selected(), this.today()));

  readonly greeting = computed(() => {
    const hour = this.now().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  });

  /** % of today's patients completed (Cancelled and No Show not counted). */
  readonly progress = computed(() => {
    const active = this.todayAppts().filter(a => a.status !== 'Cancelled' && a.status !== 'No Show');
    if (active.length === 0) return 0;
    return Math.round((this.countStatus(active, 'Completed') / active.length) * 100);
  });

  /** "Next patient" button: In Consultation -> Checked In -> next Confirmed. */
  readonly nextUp = computed(() => findNextUp(this.todayAppts(), hhmm(this.now())));

  // ===============================================================
  // Tiles
  // ===============================================================
  readonly tiles = computed<Tile[]>(() => {
    const stats = this.todayStats();
    const list = this.todayAppts();
    const labs = this.labs();

    const booked = list.filter(a => a.status !== 'Cancelled').length;
    const total = num(stats['opd']) ?? booked;
    const yesterday = num(stats['prvapts']);
    const completed = this.countStatus(list, 'Completed');
    const inConsultation = this.countStatus(list, 'In Consultation');
    const checkedIn = this.countStatus(list, 'Checked In');
    const confirmed = this.countStatus(list, 'Confirmed');
    const noShow = this.countStatus(list, 'No Show');
    const nextConfirmed = sortByTime(list).find(a => a.status === 'Confirmed');

    const labsReady = labs.filter(l => l.ready).length;
    const labsCritical = labs.filter(l => l.critical).length;

    const inpatients = num(stats['ips']);
    const inpatientsYesterday = num(stats['prvips']);

    // small texts
    let apptSub = 'today';
    if (yesterday !== null) apptSub = compareText(total, yesterday);

    let completedSub = this.progress() + '% seen';
    if (noShow > 0) completedSub += ' · ' + noShow + ' no show';

    let checkedInSub = 'No one waiting';
    if (inConsultation > 0) checkedInSub = inConsultation + ' in consultation';
    else if (checkedIn > 0) checkedInSub = 'waiting to be seen';

    let confirmedSub = 'None left today';
    if (nextConfirmed) confirmedSub = 'Next at ' + nextConfirmed.timeLabel;

    let labsSub = (labs.length - labsReady) + ' pending';
    if (labsCritical > 0) labsSub = labsCritical + ' critical';

    let inpatientSub = 'on your list';
    if (inpatients !== null && inpatientsYesterday !== null) inpatientSub = compareText(inpatients, inpatientsYesterday);

    return [
      { key: 'appts', label: 'Appointments', icon: 'event_available', value: total, sub: apptSub, tone: 'slate', route: 'appointments' },
      { key: 'done', label: 'Completed', icon: 'task_alt', value: completed, sub: completedSub, tone: 'green', filter: 'Completed' },
      { key: 'waiting', label: 'Checked in', icon: 'hourglass_top', value: checkedIn, sub: checkedInSub, tone: 'amber', filter: 'Checked In' },
      { key: 'upcoming', label: 'Confirmed', icon: 'schedule', value: confirmed, sub: confirmedSub, tone: 'blue', filter: 'Confirmed' },
      { key: 'labs', label: 'Labs to review', icon: 'science', value: labsReady, sub: labsSub, tone: labsCritical > 0 ? 'red' : 'violet', route: 'labs' },
      { key: 'ipd', label: 'Inpatients', icon: 'hotel', value: inpatients, sub: inpatientSub, tone: 'teal', route: 'ipd' },
    ];
  });


  ngOnInit() {
    this.loadToday();
  }


  private getDay(day: Date): Promise<any> {
    const tv: tags[] = [
      { T: 'dk1', V: mdy(day) },
      { T: 'c10', V: '1.1' },
    ];
    return firstValueFrom(this.srv.getdata('doctorappointments', tv));
  }

  /** Today: tiles, labs and the "Next patient" button. (The list loads itself.) */
  async loadToday() {
    this.now.set(new Date());
    this.loading.set(true);
    this.error.set('');

    try {
      const result = await this.getDay(this.today());

      this.todayStats.set(findRows(result, 'opd')[0] ?? {});
      this.todayAppts.set(findRows(result, 'timeLabel').map(toAppt));
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load the dashboard.');
    } finally {
      this.loading.set(false);
    }
  }

  // ===============================================================
  // Calendar
  // ===============================================================

  // The calendar and the list share "selected" through [(selected)] / [(date)],
  // so picking a day on the calendar loads it in the list by itself.

  /** (dateSelected) from <app-appt-calendar>: start with all statuses. */
  onDateSelected(day: Date) {
    this.filter.set('All');
  }

  /** Used by the tiles. */
  goToday() {
    this.selected.set(this.today());
    this.filter.set('All');
  }

  // ===============================================================
  // Clicks
  // ===============================================================

  tileClick(tile: Tile) {
    if (tile.filter) {
      this.goToday();
      this.filter.set(tile.filter);
    } else if (tile.route) {
      this.router.navigateByUrl(ROUTES[tile.route]);
    }
  }

  /** (create) / (slotClick) from <app-appt-list>: open the appointment page in "new" mode for that day (and time). */
  newAppt(day: Date, time = '') {
    const queryParams: Record<string, string | number> = { new: 1, date: mdy(day) };
    if (time) queryParams['time'] = time;          // from a calendar slot, e.g. '10:30'
    this.router.navigate(['/appointments'], { queryParams });
  }

  /** Open the appointments page on the Consultation tab for this appointment (works if it is already open too). */
  openAppt(appt: Appt) {
    this.nav.open(appt.Id);
    this.router.navigate(['/appointments']);
  }

  openLab(lab: LabItem) {
    this.router.navigate([ROUTES['labs']], { queryParams: { orderId: lab.Id, patientId: lab.patientId } });
  }

  // ===============================================================
  // Helpers used by the html
  // ===============================================================

  /** "Fatima Rahman" -> "FR" */
  initials(name: string): string {
    const words = String(name ?? '').split(' ').filter(w => w !== '');
    let result = '';
    for (const word of words.slice(0, 2)) result += word[0];
    return result.toUpperCase();
  }


  private countStatus(list: Appt[], status: ApptStatus): number {
    return list.filter(a => a.status === status).length;
  }

}

// =====================================================================
// Helper functions
// =====================================================================

/** 12 vs 10 -> "+2 vs yesterday" */
function compareText(value: number, yesterday: number): string {
  const change = value - yesterday;
  if (change === 0) return 'same as yesterday';
  if (change > 0) return '+' + change + ' vs yesterday';
  return change + ' vs yesterday';
}
