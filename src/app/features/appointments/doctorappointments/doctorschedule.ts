import {
  ChangeDetectorRef,
  Component,
  computed,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  output,
  signal,
  SimpleChanges,
  TemplateRef,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import { GHODataTable } from '../../../core/controls/table/table';
import { FormsModule } from '@angular/forms';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../core/controls/ui/spinner';
import { GhoCalendar } from '../../../core/controls/ui/calendar';
import { GhoDialog, GhoDialogRef } from '../../../core/controls/ui/dialog';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Waiting'
  | 'In Consultation'
  | 'Completed'
  | 'Cancelled';

export interface DoctorScheduleRow {
  id: number;
  appointmentDate: string | Date;
  patientId?: number;
  patientName: string;
  mrn?: string;
  age?: number;
  doctorId?: number;
  doctorName: string;
  reason?: string;
  visitType?: string;
  department?: string;
  status: AppointmentStatus;
}

@Component({
  selector: 'doctor-schedule',
  standalone: true,
  imports: [FormsModule, CommonModule, GhoIcon, GHODataTable, GhoSpinner, GhoCalendar],
  templateUrl: './doctorschedule.html',
  styleUrl: '../../schedule.css'
})
export class DoctorSchedule implements OnInit, OnChanges {
  @Output() rowclicked = new EventEmitter<any>();
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  dsday: [] = [];
  employeeId: string | null = localStorage.getItem('employeeId');
  userRole = (localStorage.getItem('role') ?? '').trim().toUpperCase();
  appointments = signal<any[]>([]);
  doctors: string[] = [];
  statuses: string[] = [];
  totalCount = computed(() => this.appointments().length);
  // Parent actions
  startConsultation = output<DoctorScheduleRow>();
  viewConsultation = output<DoctorScheduleRow>();
  createAppointment = output<void>();
  appointmentMenu = output<DoctorScheduleRow>();
  loading: boolean = false;
  selectedDate = signal<Date>(new Date());
  selectedDoctor = signal<string>('All');
  selectedStatus = signal<string>('All');
  selectedVisitType = signal<string>('All');
  searchText = signal<string>('');
  filtertext = signal<string>('');
  private dialog = inject(GhoDialog);
  @ViewChild('checkinDialog') checkinDialog!: TemplateRef<any>;
  private checkinDialogRef: GhoDialogRef<any> | null = null;

  selectedAppointment: any = null;
  isCheckingIn = false;

  ngOnInit() {
    this.get();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['drid'] && !changes['drid'].firstChange) {
      this.get();
    }
  }
  setfilter(t: string, v: string) {
    this.filtertext.set(v);
  }
  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  doctorCounts = computed(() => {
    const counts = new Map<string, number>();
    this.appointments().forEach(item => {
      const doctor = item["Doctor"];
      if (doctor) {
        counts.set(
          doctor,
          (counts.get(doctor) ?? 0) + 1
        );
      }
    });
    return Array.from(counts, ([doctor, count]) => ({
      doctor,
      count
    }));
  });


  statusCounts = computed(() => {
    const counts = new Map<string, number>();
    this.appointments().forEach(item => {
      const status = item["Status"];
      if (status) {
        counts.set(
          status,
          (counts.get(status) ?? 0) + 1
        );
      }
    });
    return Array.from(counts, ([status, count]) => ({
      status,
      count
    }));
  });

  private setAppointmentData(r: any) {
    this.res = r;

    if (r?.Status === 1 && Array.isArray(r?.Data?.[0])) {
      this.appointments.set(r.Data[0]);
      this.doctors = [
        'All',
        ...new Set(this.appointments().map(x => x['Doctor']).filter(Boolean))
      ];
      this.statuses = [
        'All',
        ...new Set(this.appointments().map(x => x['Status']).filter(Boolean))
      ];
    } else {
      this.appointments.set([]);
    }

    this.loading = false;
    this.cdr.detectChanges();
  }

  get() {
    const formattedDate = this.formatDate(this.selectedDate());

    this.filtertext.set('');
    this.loading = true;
    this.tv = [];
      // Admin: fetch all appointments for the selected date
      this.tv.push({ T: 'dk1', V: formattedDate });
      this.tv.push({ T: 'c1', V: this.srv.getsession('rol') });
      this.tv.push({ T: 'c10', V: '14' });
      this.srv.getdata('dwops', this.tv)
        .pipe(
          catchError((err) => {
            this.loading = false;
            this.srv.openDialog(
              'Appointments',
              'e',
              err?.message ?? 'Failed to load appointments.'
            );
            return throwError(() => err);
          })
        )
        .subscribe((r: any) => {
          this.setAppointmentData(r);
        });
  }


  completedCount = computed(
    () => this.appointments().filter(x => x.Status === 'Completed').length
  );

  consultationCount = computed(
    () => this.appointments().filter(x => x.Status === 'In Consultation').length
  );

  waitingCount = computed(
    () => this.appointments().filter(x => x.Status === 'Waiting').length
  );

  cancelledCount = computed(
    () => this.appointments().filter(x => x.Status === 'Cancelled').length
  );

  scheduledCount = computed(
    () => this.appointments().filter(x => x.Status === 'Scheduled').length
  );

  previousDay(): void {
    const value = new Date(this.selectedDate());
    value.setDate(value.getDate() - 1);
    this.selectedDate.set(value);
    this.get();
  }

  nextDay(): void {
    const value = new Date(this.selectedDate());
    value.setDate(value.getDate() + 1);
    this.selectedDate.set(value);
    this.get();
  }

  today(): void {
    this.selectedDate.set(new Date());
  }

  dateChanged(value: Date | null): void {
    if (value) {
      this.selectedDate.set(new Date(value));
      this.get();
    }
  }

  calendarChanged(value: Date | null): void {
    if (value) {
      this.selectedDate.set(new Date(value));
      this.get();
    }
  }

  searchChanged(event: Event): void {
    this.searchText.set((event.target as HTMLInputElement).value);
  }

  setStatus(status: string): void {
    this.selectedStatus.set(status);
  }

  openRow(row: DoctorScheduleRow): void {
    if (
      row.status === 'Waiting' ||
      row.status === 'In Consultation'
    ) {
      this.startConsultation.emit(row);
      return;
    }

    this.viewConsultation.emit(row);
  }

  actionText(row: DoctorScheduleRow): string {
    switch (row.status) {
      case 'Waiting':
        return 'Start Consultation';
      case 'In Consultation':
        return 'Resume';
      default:
        return 'View';
    }
  }

  actionIcon(row: DoctorScheduleRow): string {
    switch (row.status) {
      case 'Waiting':
        return 'play_arrow';
      case 'In Consultation':
        return 'resume';
      default:
        return 'visibility';
    }
  }

  statusClass(status: AppointmentStatus): string {
    return status.toLowerCase().replace(/\s+/g, '-');
  }

  initials(name: string): string {
    if (!name?.trim()) return '?';

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(x => x.charAt(0))
      .join('')
      .toUpperCase();
  }

  private sameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  handleRowClick(row: any): void {
    const status = String(row?.Status ?? '')
      .trim()
      .toLowerCase()
      .replace(/[-_]/g, ' ');

    if (status === 'confirmed' || status === 'no show') {
      this.selectedAppointment = row;

      this.dialog.open(ReusableDialogComponent, {
        bare: true,
        width: '480px',
        maxWidth: '100%',
        disableClose: true,
        data: {
          title: 'Patient Check-in',
          message: 'Do you want to check in this patient?',
          type: 'question',
          confirmText: 'Confirm Check-in',
          cancelText: 'Cancel',
          onConfirm: async () => await this.checkInAppointment(row)
        }
      });

      return;
    }

    if (status === 'checked in') {
      this.selectedAppointment = row;

      this.dialog.open(ReusableDialogComponent, {
        bare: true,
        width: '480px',
        maxWidth: '100%',
        disableClose: true,
        data: {
          title: 'Start In-Consultation',
          message: 'Do you want to move this patient to in-consultation?',
          type: 'question',
          confirmText: 'Start Consultation',
          cancelText: 'Cancel',
          onConfirm: async () => await this.startInConsultation(row)
        }
      }).afterClosed().subscribe(result => {
        if (result === true) {
          this.rowclicked.emit(row);
        }
      });

      return;
    }

    this.rowclicked.emit(row);
  }


  async checkInAppointment(appointment: any): Promise<boolean> {
    const tv: tags[] = [
      { T: 'dk1', V: String(appointment.ID) },
      { T: 'c10', V: '26' }
    ];

    try {
      const r: any = await firstValueFrom(
        this.srv.getdata('assist', tv)
      );

      if (r.Status === 1) {
        this.srv.openDialog(
          'Appointment',
          's',
          'Patient successfully checked in.'
        );

        this.get();

        return true;
      }

      this.srv.openDialog(
        'Appointment',
        'w',
        r.Info || 'Unable to check in patient.'
      );

      return false;
    } catch (err: any) {
      this.srv.openDialog(
        'Appointment',
        'e',
        err?.message ?? 'Unable to check in patient. Please try again.'
      );

      return false;
    }
  }

  async startInConsultation(appointment: any): Promise<boolean> {
    const tv: tags[] = [
      { T: 'dk1', V: String(appointment.ID) },
      { T: 'c10', V: '27' }
    ];
    try {
      const r: any = await firstValueFrom(
        this.srv.getdata('assist', tv)
      );

      if (r.Status === 1) {
        this.srv.openDialog(
          'Appointment',
          's',
          'Patient moved to in-consultation successfully.'
        );
        this.get();
        return true;
      }

      this.srv.openDialog(
        'Appointment',
        'w',
        r.Info || 'Unable to start consultation.'
      );
      return false;
    } catch (err: any) {
      this.srv.openDialog(
        'Appointment',
        'e',
        err?.message ?? 'Unable to start consultation. Please try again.'
      );
      return false;
    }
  }

}
