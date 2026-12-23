import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostListener,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input
} from '@angular/core';

import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { catchError, of } from 'rxjs';
import { tags, ghoresult } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { AppointmentListPopover, AppointmentRow } from '../../../../core/controls/appointment-list-popover/appointment-list-popover';
import { GhoSpinner } from '../../../../core/controls/ui/spinner';

export interface MonthScheduleApiItem {
  DayOfMonth: string | number;
  DoctorID: number | string;
  Doctor: string;
  patientName: string;
  cnt?: number;
}

export interface MonthDoctorItem {
  doctorId: number;
  doctor: string;
  count: number;
  patientName: string;
}

interface DayCell {
  date: Date;
  dayNum: number;
  fullDate: string;
  inCurrentMonth: boolean;
  isToday: boolean;
  count: number;
  doctors: MonthDoctorItem[];
}

const WEEKDAY_LABELS = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat'
];

@Component({
  selector: 'app-month-view-calendar',
  standalone: true,
  imports: [CommonModule, GhoSpinner, AppointmentListPopover],
  templateUrl: './month-view-calendar.component.html',
  styleUrls: [
    './month-view-calendar.component.css',
    '../calendar.css'
  ]
})
export class MonthViewCalendarComponent
  implements OnInit, OnChanges {

  private cdr = inject(ChangeDetectorRef);
  private srv = inject(GHOService);
  private router = inject(Router);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  private doctorsByDay = new Map<number, MonthDoctorItem[]>();
  private appointmentRequestId = 0;

  readonly drid = input<string>('0');
  readonly selectedDate = input<Date>(new Date());
  readonly selectedTime = input<string>('');

  @Output() dayClick = new EventEmitter<Date>();

  readonly weekdayLabels = WEEKDAY_LABELS;
  readonly maxVisibleDoctors = 3;

  loading = false;
  appointmentLoading = false;
  monthLabel = '';
  weeks: DayCell[][] = [];

  popover = {
    open: false,
    x: 0,
    y: 0,
    doctorId: '',
    doctorName: '',
    date: '',
    time: '',
    rows: [] as AppointmentRow[]
  };

  // Click popover for the "+N more" button (lists ALL doctors of the day)
  morePopup = {
    open: false,
    x: 0,
    y: 0,
    doctors: [] as MonthDoctorItem[],
    day: null as DayCell | null
  };

  ngOnInit(): void {
    this.loadSchedule();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['selectedDate'] &&
      !changes['selectedDate'].firstChange
    ) {
      this.closePopover();
      this.loadSchedule();
    }
    if (
      changes['drid'] &&
      !changes['drid'].firstChange
    ) {
      this.closePopover();
      this.loadSchedule();
    }
  }

  private formatMmDdYyyy(date: Date): string {
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${mm}/${dd}/${date.getFullYear()}`;
  }

  loadSchedule(): void {
    this.loading = true;
    this.doctorsByDay.clear();
    this.tv = [
      {
        T: 'dk1',
        V: this.formatMmDdYyyy(this.selectedDate())
      },
      {
        T: 'c10',
        V: '4'
      }
    ];

    this.srv.getdata('dwsch', this.tv)
      .pipe(
        catchError(err => {
          this.loading = false;
          this.buildMonthGrid();
          this.srv.openDialog(
            'Month Schedule',
            'e',
            err?.message ?? 'Failed to load Schedule Info.'
          );
          this.cdr.detectChanges();
          return of(null);
        })
      )
      .subscribe(r => {
        if (!r) {
          return;
        }
        this.res = r;
        if (r.Status == 1) {
          const rows = this.extractRows(r.Data);
          this.buildDailyCounts(rows);
        } else {
          this.srv.openDialog(
            'Month Schedule',
            'w',
            this.res.Info
          );
        }
        this.buildMonthGrid();
        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  private extractRows(data: any): MonthScheduleApiItem[] {
    if (typeof data === 'string') {
      try {
        return this.extractRows(JSON.parse(data));
      } catch {
        return [];
      }
    }
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }
    if (Array.isArray(data[0])) {
      return data[0];
    }
    if (typeof data[0] === 'object') {
      return data;
    }
    return [];
  }

  private buildDailyCounts(rows: MonthScheduleApiItem[]): void {
    this.doctorsByDay.clear();

    for (const row of rows) {
      const day = Number(row.DayOfMonth);
      const doctorId = Number(row.DoctorID);

      if (
        !Number.isInteger(day) ||
        day < 1 ||
        day > 31 ||
        !Number.isInteger(doctorId) ||
        doctorId <= 0
      ) {
        continue;
      }

      const doctor =
        (row.Doctor ?? '').replace(/\s+/g, ' ').trim();

      // Prefer the actual count returned by SQL.
      // Fall back to parsing "4 - Doctor Name".
      const match = /^\s*(\d+)\s*-/.exec(row.patientName ?? '');

      const count = Number(row.cnt ?? (match ? match[1] : 0));

      const item: MonthDoctorItem = {
        doctorId,
        doctor,
        count,
        patientName: row.patientName || `${count} - ${doctor}`
      };

      const list = this.doctorsByDay.get(day) ?? [];

      // Avoid duplicate doctor entries for the same day.
      const existing = list.find(
        d => d.doctorId === doctorId
      );

      if (existing) {
        existing.count += count;
        existing.patientName = `${existing.count} - ${existing.doctor}`;
      } else {
        list.push(item);
      }

      this.doctorsByDay.set(day, list);
    }

    this.doctorsByDay.forEach(list => {
      list.sort((a, b) => b.count - a.count);
    });
  }

  buildMonthGrid(): void {
    const year = this.selectedDate().getFullYear();
    const month = this.selectedDate().getMonth();
    const today = new Date();

    this.monthLabel = this.selectedDate().toLocaleDateString(
      undefined,
      {
        month: 'long',
        year: 'numeric'
      }
    );

    const firstOfMonth = new Date(year, month, 1);
    const gridStart = new Date(firstOfMonth);

    gridStart.setDate(
      firstOfMonth.getDate() - firstOfMonth.getDay()
    );

    const totalCells = 42;
    const days: DayCell[] = [];

    for (let i = 0; i < totalCells; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);

      const inCurrentMonth = d.getMonth() === month;
      const dayNum = d.getDate();

      const doctors = inCurrentMonth
        ? (this.doctorsByDay.get(dayNum) ?? [])
        : [];

      const totalCount = doctors.reduce(
        (sum, doctor) => sum + doctor.count,
        0
      );

      days.push({
        date: d,
        dayNum,
        fullDate: d.toLocaleDateString(undefined, {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        inCurrentMonth,
        isToday: this.isSameDay(d, today),
        count: totalCount,
        doctors
      });
    }

    this.weeks = [];

    for (let i = 0; i < totalCells; i += 7) {
      this.weeks.push(days.slice(i, i + 7));
    }
  }

  onDayClick(day: DayCell): void {
    this.dayClick.emit(day.date);
  }

  isSameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  // ---------- "+N more" click popover ----------

  toggleMorePopup(day: DayCell, ev: MouseEvent): void {
    ev.stopPropagation();

    // Clicking the same button again closes it
    if (this.morePopup.open && this.morePopup.day === day) {
      this.closeMorePopup();
      return;
    }

    const target = ev.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    const panelWidth = 260;
    const panelHeight = Math.min(
      340,
      day.doctors.length * 34 + 56
    );

    const x = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - panelWidth - 12)
    );

    // Open below the button; flip above if there is no room
    let y = rect.bottom + 4;
    if (y + panelHeight > window.innerHeight - 12) {
      y = Math.max(8, rect.top - panelHeight - 4);
    }

    this.morePopup = {
      open: true,
      x,
      y,
      doctors: day.doctors,   // all doctors for the day
      day
    };
  }

  closeMorePopup(): void {
    if (!this.morePopup.open) {
      return;
    }
    this.morePopup = { ...this.morePopup, open: false };
  }

  openAppointmentsFromMore(
    doctor: MonthDoctorItem,
    ev: MouseEvent
  ): void {
    ev.stopPropagation();
    const day = this.morePopup.day;
    if (!day) {
      return;
    }
    this.closeMorePopup();
    this.openAppointments(day, doctor, ev);
  }

  // ---------- Appointment list popover ----------

  openAppointments(
    day: DayCell,
    doctor: MonthDoctorItem,
    ev: MouseEvent
  ): void {
    ev.stopPropagation();

    const panelWidth = 650;
    const panelHeight = 430;

    const x = Math.max(
      8,
      Math.min(
        ev.clientX,
        window.innerWidth - panelWidth - 12
      )
    );

    const y = Math.max(
      8,
      Math.min(
        ev.clientY + 12,
        window.innerHeight - panelHeight - 12
      )
    );

    this.popover = {
      open: true,
      x,
      y,
      doctorId: String(doctor.doctorId),
      doctorName: doctor.doctor,
      date: this.formatMmDdYyyy(day.date),
      time: this.selectedTime() || '',
      rows: []
    };

    this.getAppointments();
  }

  getAppointments(): void {
    const requestId = ++this.appointmentRequestId;
    this.appointmentLoading = true;
    this.popover.rows = [];
    this.tv = [
      {
        T: 'dk1',
        V: this.popover.date
      },
      {
        T: 'dk2',
        V: this.popover.doctorId
      },
      {
        T: 'c1',
        V: this.popover.time
      },
      {
        T: 'c10',
        V: '5'
      }
    ];

    this.srv.getdata('dwsch', this.tv)
      .pipe(
        catchError(err => {

          if (requestId !== this.appointmentRequestId) {
            return of(null);
          }

          this.appointmentLoading = false;

          this.srv.openDialog(
            'Appointments',
            'e',
            err?.message ?? 'Failed to load appointments.'
          );

          this.cdr.detectChanges();

          return of(null);
        })
      )
      .subscribe(r => {
        if (requestId !== this.appointmentRequestId) {
          return;
        }
        this.appointmentLoading = false;
        if (!r) {
          this.cdr.detectChanges();
          return;
        }
        if (r.Status == 1 || Array.isArray(r.Data)) {
          this.popover.rows =
            this.extractAppointmentRows(r.Data);
        } else {
          this.popover.rows = [];
          this.srv.openDialog(
            'Appointments',
            'w',
            r.Info || 'No appointments found.'
          );
        }
        this.cdr.detectChanges();
      });
  }

  private extractAppointmentRows(
    data: any
  ): AppointmentRow[] {
    if (typeof data === 'string') {
      try {
        return this.extractAppointmentRows(
          JSON.parse(data)
        );
      } catch {
        return [];
      }
    }

    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }
    if (Array.isArray(data[0])) {
      return data[0];
    }
    if (typeof data[0] === 'object') {
      return data;
    }
    return [];
  }

  onAppointmentRowClick(row: AppointmentRow): void {
    const role = (sessionStorage.getItem('rol') ?? '').trim().toUpperCase();
    const isDoctor = role === 'D' || role === 'DOCTOR';

    if (isDoctor) {
      const appointmentId = row.ID;
      if (
        appointmentId === undefined ||
        appointmentId === null ||
        appointmentId === ''
      ) {
        console.error('Appointment ID not found:', row);
        return;
      }
      sessionStorage.setItem('appointmentId', String(appointmentId));
      this.closePopover();
      this.router.navigate(['/appointments'], {
        queryParams: { appointmentId }
      });
    } else {
      const patientId = row.PatientID;
      if (
        patientId === undefined ||
        patientId === null ||
        patientId === ''
      ) {
        console.error('Patient ID not found:', row);
        return;
      }
      sessionStorage.setItem('patientId', String(patientId));
      this.closePopover();
      this.router.navigate(['/patients'], {
        queryParams: { patientId }
      });
    }
  }

  closePopover(): void {
    this.appointmentRequestId++;
    this.closeMorePopup();
    this.popover = {
      ...this.popover,
      open: false,
      rows: []
    };
    this.appointmentLoading = false;
    this.cdr.detectChanges();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closePopover();
  }

  get morePopupTotal(): number {
    return this.morePopup.doctors.reduce((sum, d) => sum + d.count, 0);
  }

  getInitials(name: string): string {
    const parts = (name ?? '')
      .replace(/^(dr\.?|doctor)\s+/i, '')
      .trim()
      .split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.morePopup.open) {
      this.closeMorePopup();
      this.cdr.detectChanges();
    }
  }
}