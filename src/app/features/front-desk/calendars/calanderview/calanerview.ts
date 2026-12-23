import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, throwError } from 'rxjs';
import { tags } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../services/utilities';
import { ApptBooking } from '../../../appointments/appointmentbooking/booking';
import { FrontDeskSchedule } from '../../frontdeskschedule/frontdeskschedule';
import { ScheduleCalendar } from '../daily/schedulecalendar';
import { MonthViewCalendarComponent } from '../month/month-view-calendar.component';
import { WeekViewCalendarComponent } from '../week/week-view-calendar.component';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../../core/controls/ui/date-pop';

type DisplayMode = 'table' | 'calendar';
type CalendarView = 'daily' | 'week' | 'month';

@Component({
  selector: 'calander-view',
  standalone: true,
  imports: [CommonModule, GhoIcon, ApptBooking, FrontDeskSchedule, ScheduleCalendar, WeekViewCalendarComponent, MonthViewCalendarComponent, GhoDatePop],
  templateUrl: './calanerview.html',
  styleUrls: ['./calanerview.scss'],
})
export class CalanderView {
  readonly calOpen = signal(false);
  srv = inject(GHOService);
  tv: tags[] = [];
  idx: number = 0;
  selectedDate = new Date();
  selectedStatus = 'total';
  refreshHandle = 0;
  visitDate = new Date();
  appointmentList: any = {};
  appointmentData: any[] = [];
  appointmentId: string = "";
  patientId: string = "0";
  private utl = inject(GHOUtitity);
  private cdr = inject(ChangeDetectorRef);
  stepMinutes: number = 30;
  viewmode = signal<string>('daily');

  isbooking: boolean = false;
  isAppointmentJourney = false;

  displayMode = signal<DisplayMode>('table');

  readonly calendarViews: { key: CalendarView; label: string }[] = [
    { key: 'daily', label: 'Day' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
  ];

  readonly intervalOptions = [60, 30, 15];

  setDisplayMode(mode: DisplayMode) {
    this.displayMode.set(mode);
    if (mode === 'calendar') {
      this.viewmode.set('daily');
    }
  }

  setCalendarView(view: CalendarView) {
    this.viewmode.set(view);
  }

  changeInterval(minutes: number) {
    this.minchanges(minutes);
  }

  stepDate(direction: 1 | -1) {
    const d = new Date(this.visitDate);
    const range = this.displayMode() === 'table' ? 'daily' : this.viewmode();
    if (range === 'week') {
      d.setDate(d.getDate() + 7 * direction);
    } else if (range === 'month') {
      d.setDate(1); // avoid 31 Jan → 3 Mar overflow
      d.setMonth(d.getMonth() + direction);
    } else {
      d.setDate(d.getDate() + direction);
    }
    this.emitDate(d);
  }

  goToday() {
    this.emitDate(new Date());
  }

  pickDate(date: Date | null) {
    if (date) this.emitDate(new Date(date));
  }

  private emitDate(date: Date) {
    this.daychange({ selectedDate: date, intervalMinutes: this.stepMinutes });
  }

  get stepUnit(): string {
    if (this.displayMode() === 'table') return 'day';
    return this.viewmode() === 'week' ? 'week' : this.viewmode() === 'month' ? 'month' : 'day';
  }

  get dateLabel(): string {
    const d = this.visitDate;
    const range = this.displayMode() === 'table' ? 'daily' : this.viewmode();

    if (range === 'month') {
      return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }

    if (range === 'week') {
      const start = new Date(d);
      start.setDate(d.getDate() - d.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const sameYear = start.getFullYear() === end.getFullYear();
      const sameMonth = sameYear && start.getMonth() === end.getMonth();
      const endText = end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const startText = sameMonth
        ? String(start.getDate())
        : start.toLocaleDateString('en-GB', sameYear
          ? { day: 'numeric', month: 'short' }
          : { day: 'numeric', month: 'short', year: 'numeric' });
      return `${startText} – ${endText}`;
    }

    return d
      .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      .replace(/^(\w+)\s/, '$1, ');
  }


  openJourney() {
    this.isAppointmentJourney = true;
  }
  minchanges(k: any) {
    this.stepMinutes = k
    this.loadAppointments(this.selectedDate);
  }

  daychange(k: any) {
    this.visitDate = new Date(k.selectedDate);
    this.stepMinutes = k.intervalMinutes;
    this.loadAppointments(this.visitDate);
  }
  ngOnInit() {
    //this.loadAppointments(this.visitDate);
  }

  aptselected(r: any) {
    this.appointmentId = r.toString();
    console.log('Passing appointment ID:', this.appointmentId);
    this.isbooking = true;
    this.cdr.detectChanges();
  }

  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(Number(year), Number(month) - 1, Number(day));

    this.visitDate = selectedDate;

    this.loadAppointments(selectedDate);
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  loadAppointments(date: Date) {
    const formattedDate = this.formatDate(date);
    this.tv = [];
    this.tv.push({
      T: 'dk1',
      V: formattedDate,

    });

    this.tv.push({
      T: 'c10',
      V: '14',
    });

    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Appointments', 'e', err?.message ?? 'Failed to load appointments.');

          return throwError(() => err);
        }),
      )
      .subscribe((r: any) => {
        this.appointmentList = r ?? {};

        if (
          this.appointmentList?.Data &&
          Array.isArray(this.appointmentList.Data) &&
          this.appointmentList.Data.length > 0
        ) {
          this.appointmentData = this.appointmentList.Data[0];
          this.cdr.detectChanges();
        } else {
          this.appointmentData = [];
          this.cdr.detectChanges();
        }
        this.cdr.detectChanges();
      });
  }
}