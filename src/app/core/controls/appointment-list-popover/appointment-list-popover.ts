import {
  Component,
  EventEmitter,
  Output,
  OnChanges,
  SimpleChanges,
  HostListener,
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GhoPager, GhoPageEvent } from '../ui/pager';
import { ApptBooking } from '../../../features/appointments/appointmentbooking/booking';

export interface AppointmentRow {
  ID?: number | string;
  PatientID?: number | string;
  Patient?: string;
  Age?: string | number;
  Gender?: string;
  Doctor?: string;
  Time?: string;
  Type?: string | null;
  Status?: string;
}

@Component({
  selector: 'app-appointment-list-popover',
  standalone: true,
  imports: [
    CommonModule,
    GhoIcon,
    GhoSpinner,
    GhoPager,
    ApptBooking
  ],
  templateUrl: './appointment-list-popover.html',
  styleUrls: ['./appointment-list-popover.scss']
})
export class AppointmentListPopover implements OnChanges {

  readonly open = input(false);
  readonly x = input(0);
  readonly y = input(0);
  readonly doctorId = input('');
  readonly date = input('');
  readonly time = input('');
  readonly rows = input<AppointmentRow[]>([]);
  readonly loading = input(false);
  readonly doctorName = input('');

  @Output() closed = new EventEmitter<void>();
  @Output() appointmentSelected =
    new EventEmitter<AppointmentRow>();

  filterText = '';

  pageSize = 10;
  pageIndex = 0;
  showBooking = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open()) {
      this.filterText = '';
      this.pageIndex = 0;
    }

    if (changes['rows']) {
      this.pageIndex = 0;
    }
  }

  createAppointment(event: MouseEvent): void {
    event.stopPropagation();
    this.showBooking = true;
  }

  closeBooking(): void {
    this.showBooking = false;
  }
  get filteredAppointments(): AppointmentRow[] {
    const search = this.filterText.trim().toLowerCase();

    if (!search) {
      return this.rows();
    }

    return this.rows().filter(row => {
      return (
        String(row.ID ?? '').toLowerCase().includes(search) ||
        String(row.Patient ?? '').toLowerCase().includes(search) ||
        String(row.Age ?? '').toLowerCase().includes(search) ||
        String(row.Time ?? '').toLowerCase().includes(search) ||
        String(row.Gender ?? '').toLowerCase().includes(search) ||
        String(row.Doctor ?? '').toLowerCase().includes(search) ||
        String(row.Type ?? '').toLowerCase().includes(search) ||
        String(row.Status ?? '').toLowerCase().includes(search)
      );
    });
  }

  get paginatedAppointments(): AppointmentRow[] {
    const startIndex = this.pageIndex * this.pageSize;
    return this.filteredAppointments.slice(
      startIndex,
      startIndex + this.pageSize
    );
  }

  onPageChange(event: GhoPageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  onFilterChange(value: string): void {
    this.filterText = value;
    this.pageIndex = 0;
  }

  onRowClick(row: AppointmentRow): void {
    if (
      row.ID === undefined ||
      row.ID === null ||
      row.ID === ''
    ) {
      console.error('Appointment ID not found:', row);
      return;
    }
    this.appointmentSelected.emit(row);
  }

  close(): void {
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showBooking) this.closeBooking();
    else if (this.open()) this.close();
  }

  stopPropagation(event: MouseEvent): void {
    event.stopPropagation();
  }

  initials(name?: string): string {
    const p = String(name ?? '').trim().split(' ').filter((x) => x);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  }

  sexClass(g?: string): string {
    const s = String(g ?? '').trim().toLowerCase();
    return s.startsWith('m') ? 'male' : s.startsWith('f') ? 'female' : 'other';
  }

  statusTone(st?: string): string {
    const s = String(st ?? '').toLowerCase();
    if (s.includes('cancel') || s.includes('no show') || s.includes('noshow')) return 'bad';
    if (s.includes('done') || s.includes('complete') || s.includes('checked') || s.includes('confirm')) return 'ok';
    if (s.includes('wait') || s.includes('pending') || s.includes('sched') || s.includes('book')) return 'warn';
    return 'neutral';
  }

}
