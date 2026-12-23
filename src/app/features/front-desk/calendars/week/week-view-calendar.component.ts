import {
  ChangeDetectorRef,
  Component,
  HostListener,
  inject,
  OnChanges,
  OnInit,
  SimpleChanges,
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { catchError, of } from 'rxjs';

import { tags, ghoresult } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';

import {
  AppointmentListPopover,
  AppointmentRow
} from '../../../../core/controls/appointment-list-popover/appointment-list-popover';

export interface SlotApiItem {
  slot: string;
  Tfrom: number;
}

export interface ApptApiRow {
  dr: string | null;
  DoctorID: number | string;
  cnt: number;
  Patient: string;
  ID: number;
  PatientID: number;
  Age: string;
  PPhone: string;
  Tfrom: number;
  dd: number;
}

export interface DoctorGroup {
  dr: string;
  doctorId: number;
  cnt: number;
}

interface DayColumn {
  date: Date;
  label: string;
  dayNum: string;
  weekday: number;
  isToday: boolean;
}

@Component({
  selector: 'app-week-view-calendar',
  standalone: true,
  imports: [
    CommonModule,
    AppointmentListPopover
  ],
  templateUrl: './week-view-calendar.component.html',
  styleUrls: [
    '../calendar.css',
    './week-view-calendar.component.css'
  ]
})
export class WeekViewCalendarComponent implements OnInit, OnChanges {

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly srv = inject(GHOService);
  private readonly router = inject(Router);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  slots: SlotApiItem[] = [];
  drs: ApptApiRow[] = [];

  readonly selectedDate = input<Date>(new Date());
  readonly dayStart = input('07:00 AM');
  readonly dayEnd = input('11:00 PM');
  readonly intervalMinutes = input(60);

  loading = false;
  appointmentLoading = false;
  errorMessage = '';

  weekDays: DayColumn[] = [];

  private groups = new Map<string, DoctorGroup[]>();
  private appointmentRequestId = 0;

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

  ngOnInit(): void {
    this.buildWeekDays();
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['selectedDate'] &&
      !changes['selectedDate'].firstChange
    ) {
      this.closePopover();
      this.buildWeekDays();
      this.load();
    }
  }

  private buildWeekDays(): void {
    const start = this.startOfWeek(this.selectedDate());
    const today = new Date();

    this.weekDays = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(start);

      date.setDate(start.getDate() + i);

      return {
        date,
        label: date.toLocaleDateString(undefined, {
          weekday: 'short'
        }),
        dayNum: String(date.getDate()).padStart(2, '0'),
        weekday: date.getDay() + 1,
        isToday: this.isSameDay(date, today)
      };
    });
  }


  load(): void {
    this.loading = true;
    this.errorMessage = '';
    const weekStart = this.startOfWeek(this.selectedDate());
    this.tv = [
      {
        T: 'dk1',
        V: this.formatMmDdYyyy(weekStart)
      },
      {
        T: 'dk2',
        V: String(this.intervalMinutes())
      },
      {
        T: 'c10',
        V: '3'
      }
    ];

    this.srv.getdata('dwsch', this.tv)
      .pipe(
        catchError(err => {
          this.loading = false;
          this.slots = [];
          this.drs = [];
          this.groups.clear();
          this.errorMessage =
            err?.message ?? 'Failed to load schedule information.';
          this.srv.openDialog(
            'Week Schedule',
            'e',
            this.errorMessage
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
          this.slots = r.Data?.[0] ?? [];
          this.drs = r.Data?.[1] ?? [];
          this.buildGroups(this.drs);
        } else {
          this.slots = [];
          this.drs = [];
          this.groups.clear();
          this.errorMessage =
            this.res.Info || 'No schedule data found.';
          this.srv.openDialog(
            'Week Schedule',
            'w',
            this.errorMessage
          );
        }
        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  private buildGroups(rows: ApptApiRow[]): void {
    const map = new Map<string, DoctorGroup[]>();
    for (const row of rows) {
      const key = `${Number(row.dd)}-${Number(row.Tfrom)}`;
      const doctor =
        (row.dr ?? '').replace(/\s+/g, ' ').trim() ||
        'Unassigned';
      const doctorId = Number(row.DoctorID);
      if (!Number.isInteger(doctorId) || doctorId <= 0) {
        console.warn('Invalid DoctorID in Mode 3 response:', row);
        continue;
      }
      let list = map.get(key);
      if (!list) {
        list = [];
        map.set(key, list);
      }
      let group = list.find(
        item =>
          item.doctorId === doctorId &&
          item.dr === doctor
      );
      if (!group) {
        group = {
          dr: doctor,
          doctorId,
          cnt: 0
        };
        list.push(group);
      }
      group.cnt = Number(row.cnt) || 0;
    }
    map.forEach(list => {
      list.sort((a, b) => a.dr.localeCompare(b.dr));
    });
    this.groups = map;
  }
  groupsFor(dd: number, tfrom: number): DoctorGroup[] {
    return this.groups.get(`${dd}-${tfrom}`) ?? [];
  }
  openAppointments(
    group: DoctorGroup,
    day: DayColumn,
    slotLabel: string,
    event: MouseEvent
  ): void {
    event.stopPropagation();
    const doctorId = Number(group.doctorId);
    if (!Number.isInteger(doctorId) || doctorId <= 0) {
      this.srv.openDialog(
        'Appointments',
        'w',
        'Invalid Doctor ID. Please check the Mode 3 schedule response.'
      );
      return;
    }
    const panelWidth = 650;
    const panelHeight = 430;
    const x = Math.max(
      8,
      Math.min(
        event.clientX,
        window.innerWidth - panelWidth - 12
      )
    );

    const y = Math.max(
      8,
      Math.min(
        event.clientY + 12,
        window.innerHeight - panelHeight - 12
      )
    );

    this.popover = {
      open: true,
      x,
      y,
      doctorId: String(doctorId),
      doctorName: group.dr || 'Unassigned',
      date: this.formatMmDdYyyy(day.date),
      time: slotLabel,
      rows: []
    };
    this.getAppointments();
  }

  getAppointments(): void {
    const requestId = ++this.appointmentRequestId;
    const doctorId = Number(this.popover.doctorId);
    if (!Number.isInteger(doctorId) || doctorId <= 0) {
      this.appointmentLoading = false;
      return;
    }
    this.appointmentLoading = true;
    this.popover.rows = [];
    this.tv = [
      {
        T: 'dk1',
        V: this.popover.date
      },
      {
        T: 'dk2',
        V: String(doctorId)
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

  private extractAppointmentRows(data: any): AppointmentRow[] {
    if (typeof data === 'string') {
      try {
        return this.extractAppointmentRows(JSON.parse(data));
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
      console.error('Invalid appointment ID:', row);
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
      console.error('Invalid patient ID:', row);
      return;
    }

    sessionStorage.removeItem('appointmentId'); 
    sessionStorage.setItem('patientId', String(patientId));
    this.closePopover();
    this.router.navigate(['/patients'], {
      queryParams: { patientId }
    });
  }
}

  closePopover(): void {
    this.appointmentRequestId++;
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
    if (this.popover.open) {
      this.closePopover();
    }
  }
  private isSameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  private startOfWeek(date: Date): Date {
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    start.setHours(0, 0, 0, 0);
    return start;
  }
  private formatMmDdYyyy(date: Date): string {
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${mm}/${dd}/${date.getFullYear()}`;
  }
}
