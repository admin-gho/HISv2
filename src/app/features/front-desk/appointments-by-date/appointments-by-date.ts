import { ChangeDetectorRef, Component, EventEmitter, inject, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GhoDatePickerComponent } from '../../../core/controls/calendar/gho-date-picker';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { catchError, throwError } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

@Component({
  selector: 'app-appointments-by-date',
  standalone: true,
  imports: [CommonModule, GhoTabs, GhoTab, GhoTabLabel, GhoIcon, GhoDatePickerComponent],
  templateUrl: './appointments-by-date.html',
  styleUrl: './appointments-by-date.scss',
})
export class AppointmentsByDate implements OnInit {
  date: Date = new Date();
  activeTab: 'all' | 'checked-in' | 'pending' = 'all';
  selectedAppointmentId: number | null = null;

  @Output() appointmentSelected = new EventEmitter<any>();
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);

  appointmentData: any[] = [];

  ngOnInit() {
    this.loadAppointments(this.date);
  }

  onTabChange(index: number) {
    if (index === 0) this.activeTab = 'all';
    if (index === 1) this.activeTab = 'checked-in';
    if (index === 2) this.activeTab = 'pending';
  }

  onDateSelected(dateStr: string) {
    if (!dateStr) return;
    const [month, day, year] = dateStr.split('/');
    this.date = new Date(Number(year), Number(month) - 1, Number(day));
    this.loadAppointments(this.date);
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${month}/${day}/${date.getFullYear()}`;
  }

  formatTime(rawDate: string): string {
    if (!rawDate) return '';

    const parsedDate = new Date(rawDate);
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
    }

    return rawDate;
  }

  loadAppointments(date: Date) {
    const tv: tags[] = [
      { T: 'dk1', V: this.formatDate(date) },
      { T: 'c10', V: '14' }
    ];

    this.srv
      .getdata('dwops', tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Appointments', 'e', err?.message ?? 'Failed to load appointments.');
          return throwError(() => err);
        })
      )
      .subscribe((r: any) => {
        this.appointmentData = r?.Data?.[0] ?? [];

        if (this.appointmentData.length > 0) {

          const firstAppointment = this.appointmentData[0];

          this.selectedAppointmentId = firstAppointment.ID;
          this.appointmentSelected.emit(firstAppointment);

        } else {
          this.selectedAppointmentId = null;
        }

        this.cdr.detectChanges();
      });

  }

 selectAppointment(id: number): void {

  this.selectedAppointmentId = id;

  const appointment = this.appointmentData.find(x => x.ID === id);

  if (appointment) {
    this.appointmentSelected.emit(appointment);
  }
}

  get filteredAppointments(): any[] {
    if (this.activeTab === 'checked-in') {
      return this.appointmentData.filter(a => a.Status === '' || a.Status === 'Checked In');
    }
    if (this.activeTab === 'pending') {
      return this.appointmentData.filter(a => a.Status === 'Pending' || a.Status === '');
    }
    return this.appointmentData;
  }
}