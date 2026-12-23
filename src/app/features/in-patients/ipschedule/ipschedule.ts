
import { ChangeDetectorRef, Component, computed, EventEmitter, inject, OnInit, Output, signal } from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ActivatedRoute, Router } from '@angular/router';


import { catchError, throwError } from 'rxjs';

import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHODataTable } from '../../../core/controls/table/table';
import { AddInpatient } from '../components/add-inpatient/add-inpatient';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../core/controls/ui/spinner';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';

@Component({
  selector: 'ip-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, GhoSpinner, GHODataTable, AddInpatient, GhoDatePop],
  templateUrl: './ipschedule.html',
  styleUrl: '../../schedule.css',
  styles: [`
    .selected-date {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-top: 4px;
      padding: 2px 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--prx-blue-700);
      background: var(--prx-blue-100);
      border-radius: 10px;
    }

    .selected-date gho-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
    }

    .inpatient-filter-card {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .inpatient-filter {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 11px 10px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #475569;
      font-size: 13px;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .inpatient-filter > span {
      flex: 1;
    }

    .inpatient-filter:hover {
      background: #f0fdfa;
      color: #0e7c86;
    }

    .inpatient-filter.active {
      background: #e8f5f4;
      border-color: #b5dedb;
      color: #0e7c86;
      font-weight: 600;
    }

    .inpatient-filter gho-icon {
      width: 20px;
      height: 20px;
      font-size: 20px;
    }

    .inpatient-filter .filter-check {
      width: 17px;
      height: 17px;
      font-size: 17px;
      color: #0e7c86;
    }

    .date-picker-wrapper {
      position: relative;
      width: 100%;
    }

    .date-filter-button {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 11px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: #475569;
      text-align: left;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .date-filter-button:hover,
    .date-filter-button.active {
      background: #e8f5f4;
      color: #0e7c86;
    }

    .date-filter-content {
      display: flex;
      flex-direction: column;
      flex: 1;
      gap: 3px;
      min-width: 0;
    }

    .date-filter-content strong {
      font-size: 13px;
      font-weight: 600;
    }

    .date-filter-content small {
      font-size: 11px;
      color: #64748b;
    }

    .date-chevron {
      margin-left: auto;
      flex-shrink: 0;
    }

    .date-calendar-dropdown {
      width: 100%;
      box-sizing: border-box;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
      padding: 4px;
    }

    .date-calendar-dropdown mat-calendar {
      display: block;
      width: 100%;
    }
  `]
})
export class IPSchedule implements OnInit {

  @Output() rowclicked = new EventEmitter<any>();
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  employeeId: string | null = localStorage.getItem('employeeId');
  dsday: [] = [];
  appointments = signal<any[]>([]);
  doctors: string[] = [];
  statuses: string[] = [];
  totalCount = computed(() => this.appointments().length);
  loading:boolean = false;
  isAddInpatient:boolean=false
  showCalendar = signal(false);
  selectedDate = signal<Date | null>(null);
  showReadyCalendar = signal(false);
  readyDischargeDate = signal<Date | null>(null);
  selectedVisitType = signal<string>('All');
  filtertext = signal<string>('');
  inpatientFilter = signal<string>('1');
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  searchText = '';
  isSearchActive = false;
  createAppointment = signal(false);

  ngOnInit(): void {
    const filter = this.route.snapshot.queryParamMap.get('filter');
    if (filter === '5') {
      this.inpatientFilter.set('5');
      this.readyDischargeDate.set(new Date());
      this.selectedDate.set(null);
    } else {
      this.inpatientFilter.set('1');
      this.readyDischargeDate.set(null);
      this.selectedDate.set(null);
    }
    this.get();
    if (filter) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true
      });
    }
  }

  toggleCalendar(): void {
    this.showReadyCalendar.set(false);
    this.showCalendar.update(value => !value);
  }

  toggleReadyCalendar(): void {
    const filterChanged = this.inpatientFilter() !== '5';
    this.inpatientFilter.set('5');
    if (!this.readyDischargeDate()) {
      this.readyDischargeDate.set(new Date());
    }
    this.showCalendar.set(false);
    this.showReadyCalendar.update(value => !value);
    if (filterChanged) {
      this.searchText = '';
      this.isSearchActive = false;
      this.filtertext.set('');
      this.get();
    }
  }

  calendarChanged(value: Date | null): void {
    if (!value) return;
    this.searchText = '';
    this.isSearchActive = false;
    this.selectedDate.set(new Date(value));
    this.inpatientFilter.set('4');
    this.showCalendar.set(false);
    this.showReadyCalendar.set(false);
    this.filtertext.set('');
    this.get();
  }

  readyCalendarChanged(value: Date | null): void {
    if (!value) return;
    this.searchText = '';
    this.isSearchActive = false;
    this.readyDischargeDate.set(new Date(value));
    this.inpatientFilter.set('5');
    this.showReadyCalendar.set(false);
    this.showCalendar.set(false);
    this.filtertext.set('');
    this.get();
  }

  onInpatientFilterChange(value: string): void {
    this.searchText = '';
    this.isSearchActive = false;
    this.inpatientFilter.set(value);
    if (value === '5' && !this.readyDischargeDate()) {
      this.readyDischargeDate.set(new Date());
    }
    if (value !== '4' && value !== '5') {
      this.selectedDate.set(null);
    }
    this.showCalendar.set(false);
    this.showReadyCalendar.set(false);
    this.filtertext.set('');
    this.get();
  }

  setfilter(t: string, v: string): void {
    this.filtertext.set(v);
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  private formatApiDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  selectedDateLabel = computed(() => {
    const date = this.selectedDate();
    return date
      ? date.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
      : '';
  });

  doctorCounts = computed(() => {
    const counts = new Map<string, number>();
    this.appointments().forEach(item => {
      const doctor = item['Doctor'];
      if (doctor) {
        counts.set(doctor, (counts.get(doctor) ?? 0) + 1);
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
      const status = item['Status'];
      if (status) {
        counts.set(status, (counts.get(status) ?? 0) + 1);
      }
    });
    return Array.from(counts, ([status, count]) => ({
      status,
      count
    }));
  });

  get(): void {
    this.loading = true;
    this.tv = [
      { T: 'c1', V: this.inpatientFilter() },
      { T: 'c10', V: '20' }
    ];
    if (this.inpatientFilter() === '4') {
      const date = this.selectedDate() ?? new Date();
      this.tv.push({
        T: 'dk1',
        V: this.formatApiDate(date)
      });
    }
    if (this.inpatientFilter() === '5') {
      const date = this.readyDischargeDate() ?? new Date();
      this.tv.push({
        T: 'dk1',
        V: this.formatApiDate(date)
      });
    }
    this.srv.getdata('helper', this.tv)
      .pipe(
        catchError(err => {
          this.loading = false;
          this.srv.openDialog(
            'In-Patient Info',
            'e',
            err?.message ?? 'Failed to load in-patients.'
          );
          return throwError(() => err);
        })
      )
      .subscribe(r => {
        this.res = r;
        if (r.Status == 1) {
          this.appointments.set(r.Data?.[0] ?? []);
        } else {
          this.appointments.set([]);
          this.srv.openDialog(
            'In-Patient Info',
            'w',
            r.Info
          );
        }
        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  loadAppointments(): void {
    this.get();
  }

  searchInpatients(): void {
    const search = this.searchText.trim();
    if (!search) {
      this.clearSearch();
      return;
    }
    this.loading = true;
    this.tv = [
      { T: 'dk1', V: search },
      { T: 'c10', V: '21' }
    ];
    this.srv.getdata('helper', this.tv)
      .pipe(
        catchError(err => {
          this.loading = false;
          this.srv.openDialog(
            'In-Patient Search',
            'e',
            err?.message ?? 'Failed to search in-patients.'
          );
          return throwError(() => err);
        })
      )
      .subscribe(r => {
        this.res = r;
        if (r.Status == 1) {
          this.appointments.set(r.Data?.[0] ?? []);
          this.isSearchActive = true;
        } else {
          this.appointments.set([]);
          this.srv.openDialog(
            'In-Patient Search',
            'w',
            r.Info
          );
        }
        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  clearSearch(): void {
    this.searchText = '';
    this.isSearchActive = false;
    this.filtertext.set('');
    this.inpatientFilter.set('1');
    this.selectedDate.set(null);
    this.readyDischargeDate.set(null);
    this.showCalendar.set(false);
    this.showReadyCalendar.set(false);
    this.get();
  }

  getAdmissionID(patientID: string): string {
    const admission = this.appointments().find(
      item => String(item.ID) === String(patientID)
    );
    return admission ? String(admission.AdmissionID) : '0';
  }

  completedCount = computed(
    () => this.appointments().filter(
      x => x.Status === 'Completed'
    ).length
  );

  consultationCount = computed(
    () => this.appointments().filter(
      x => x.Status === 'In Consultation'
    ).length
  );

  waitingCount = computed(
    () => this.appointments().filter(
      x => x.Status === 'Waiting'
    ).length
  );

  cancelledCount = computed(
    () => this.appointments().filter(
      x => x.Status === 'Cancelled'
    ).length
  );

  scheduledCount = computed(
    () => this.appointments().filter(
      x => x.Status === 'Scheduled'
    ).length
  );

  previousDay(): void {
    const value = new Date(this.selectedDate() ?? new Date());
    value.setDate(value.getDate() - 1);
    this.selectedDate.set(value);
    this.inpatientFilter.set('4');
    this.loadAppointments();
  }

  nextDay(): void {
    const value = new Date(this.selectedDate() ?? new Date());
    value.setDate(value.getDate() + 1);
    this.selectedDate.set(value);
    this.inpatientFilter.set('4');
    this.loadAppointments();
  }

  today(): void {
    this.selectedDate.set(new Date());
    this.inpatientFilter.set('4');
    this.loadAppointments();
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

    addInpatient() {
    this.isAddInpatient = true;
  }
  closeInpatientAdmission(): void {
    this.isAddInpatient = false;
    this.loadAppointments()
}
}
