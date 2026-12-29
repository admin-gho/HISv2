import {
  ChangeDetectorRef,
  Component,
  computed,
  EventEmitter,
  inject,
  input,
  OnChanges,
  OnInit,
  Output,
  output,
  signal,
  SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { catchError, throwError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { DataTableComponent, TableColumn } from '../../../core/controls/app-table-component/app-table-component';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../core/controls/ui/spinner';
import { GhoCalendar } from '../../../core/controls/ui/calendar';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

@Component({
  selector: 'frontdesk-schedule',
  standalone: true,
  imports: [FormsModule, CommonModule, GhoIcon, DataTableComponent, GhoSpinner, GhoCalendar, GhoLoadError],
  templateUrl: './frontdeskschedule.html',
  styleUrl: '../../schedule.css'
})
export class FrontDeskSchedule implements OnInit, OnChanges {
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');
  @Output() rowclicked = new EventEmitter<any>();
  readonly date = input<Date>(new Date());
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  dsday: [] = [];
  appointments = signal<any[]>([]);
  doctors: string[] = [];
  statuses: string[] = [];
  totalCount = computed(() => this.appointments().length);

  createAppointment = output<void>();
  loading: boolean = false;
  selectedDate = signal<Date>(new Date());
  selectedVisitType = signal<string>('All');
  filtertext = signal<string>('');

  tableRows = computed(() => {
    const q = this.filtertext().trim().toLowerCase();
    const rows = this.appointments();
    if (!q) return rows;
    return rows.filter(row =>
      Object.values(row ?? {}).some(v => String(v ?? '').toLowerCase().includes(q))
    );
  });


  readonly columnOverrides: Record<string, Partial<TableColumn<any>>> = {
    Patient: { type: 'avatar', sortable: true },
    Age: { sortable: true },
    Doctor: { sortable: true },
    Time: { sortable: true },
    Status: {
      type: 'badge',
      sortable: true,
      badgeMap: {
        'Completed': 'success',
        'In Consultation': 'warning',
        'Waiting': 'purple',
        'Scheduled': 'info',
        'Confirmed': 'info',
        'Cancelled': 'danger',
      },
    },
  };

  private readonly idKeys = ['appointmentid', 'appointment id', 'apptid', 'id'];

  onTableRowClick(row: any) {
    const key = Object.keys(row ?? {}).find(k => this.idKeys.includes(k.toLowerCase()));
    this.rowclicked.emit(key ? row[key] : row);
  }

  ngOnInit() {
    // this.get();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['date']) {
      const date = this.date();
      console.log('Child received date:', date);
      this.selectedDate.set(new Date(date));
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

  get() {
    let v = this.formatDate(this.selectedDate());
    if (v === undefined || v === null) {
      this.appointments.set([]);
      return;
    }
    this.filtertext.set('');
    this.loading = true;
    this.loadError.set('');
    this.tv = [];
    this.tv.push({ T: 'dk1', V: v });
    this.tv.push({ T: 'c1', V: '1' });
    this.tv.push({ T: 'c10', V: '15' });
    this.srv
      .getdata('helper', this.tv)
      .pipe(
        catchError((err) => {
          this.loading = false;
          this.appointments.set([]);
          this.loadError.set('Check the connection and try again.');
          this.srv.openDialog(
            'Doctor Info',
            'e',
            err?.message ?? 'Failed to load Doctor Info.'
          );
          return throwError(() => err);
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.appointments.set(r.Data[0]);
          this.doctors = [
            'All',
            ...new Set(this.appointments().map(x => x["Doctor"]).filter(Boolean))
          ];
          this.statuses = [
            'All',
            ...new Set(this.appointments().map(x => x["Status"]).filter(Boolean))
          ];
          this.loading = false;
          this.cdr.detectChanges();
        } else {
          this.loading = false;
          this.appointments.set([]);
          this.loadError.set(r.Info || 'The server did not return the appointments.');
          this.srv.openDialog('Doctor Info', 'w', this.res.Info);
        }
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
    this.get();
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
}