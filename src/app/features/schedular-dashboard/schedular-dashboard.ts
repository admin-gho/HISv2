import { ChangeDetectorRef, Component, inject, OnInit, viewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router } from '@angular/router';
import { tags } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { catchError, throwError } from 'rxjs';
import { GhoDatePickerComponent } from '../../core/controls/calendar/gho-date-picker';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { ApptBooking } from '../appointments/appointmentbooking/booking';
import { CalanderView } from '../front-desk/calendars/calanderview/calanerview';
import { DoctorAvailability } from '../doctor-availability/doctor-availability';
import { GhoIcon } from '../../core/controls/ui/icon';

interface PatientItem { name: string; mrn: string; age: number; sex: string; initials: string; bg: string; color: string; }

interface UpNext {
  id: number | string;
  time: string;
  patient: string;
  doctor: string;
  status: 'Booked' | 'Arrived' | 'In consult';
}

@Component({
  selector: 'app-schedular-dashboard',
  imports: [
    GhoDatePickerComponent, GhoIcon, ApptBooking, GHODataWindow, CurrencyPipe, CalanderView,
    DoctorAvailability
  ],
  templateUrl: './schedular-dashboard.html',
  styleUrl: './schedular-dashboard.scss',
})
export class SchedularDashboard implements OnInit {

  attention = [
    { label: 'Unconfirmed appointments', count: 0, icon: 'event_busy', route: 'appointments', color: '#d97706', bg: '#fef3c7' },
    { label: 'Pending payments', count: 0, icon: 'payments', route: 'revenue', color: '#dc2626', bg: '#fee2e2' },
    { label: 'Lab orders to collect', count: 0, icon: 'science', route: 'externallaborders', color: '#2563eb', bg: '#dbeafe' },
    { label: 'Incomplete registrations', count: 0, icon: 'person_alert', route: 'patients', color: '#7c3aed', bg: '#ede9fe' },
  ];

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  get greetingIcon(): string {
    const h = new Date().getHours();
    if (h < 12) return 'wb_twilight';
    if (h < 17) return 'wb_sunny';
    return 'bedtime';
  }

  get greetingAccent(): { bg: string; color: string } {
    const h = new Date().getHours();
    if (h < 12) return { bg: '#fef3c7', color: '#b45309' };
    if (h < 17) return { bg: '#e6efff', color: '#2563eb' };
    return { bg: '#ece9fb', color: '#6d5bd0' };
  }

  get todayLabel(): string {
    return new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  srv = inject(GHOService);
  upcoming: UpNext[] = [];

  dstile: any = {};
  currentDate = new Date();
  tv: tags[] = [];
  isAppointment = false;
  isAddPatient = false;
  isEdit = false;
  edittitle = '';
  editoj = viewChild<GHODataWindow>('editoj');

  checkIn(u: UpNext) {
    u.status = 'Arrived';
  }

  kpis = [
    { key: 'opd', prevKey: 'prvopd', label: 'OPD Consultations', icon: 'event_available', color: '#2563eb', bg: '#e6efff', route: 'opd', prefix: '' },
    { key: 'outlab', prevKey: 'prvoutlab', label: 'External Lab Orders', icon: 'science', color: '#2563eb', bg: '#e6efff', route: 'externallaborders', prefix: '' },
    { key: 'ips', prevKey: 'prvips', label: 'IPD Patients', icon: 'hotel', color: '#6d5bd0', bg: '#ece9fb', route: 'ipd', prefix: '' },
    { key: 'hc', prevKey: 'prvhc', label: 'Home Care Requests', icon: 'home_health', color: '#16a34a', bg: '#e3f6ea', route: 'homecare', prefix: '' },
    {
      key: 'availableDoctors', prevKey: 'previousAvailableDoctors', label: 'Available Doctors', icon: 'medical_services', color: '#16a34a', bg: '#e3f6ea', route: 'doctors', prefix: ''
    },
  ];

  quickActions = [
    { label: 'Create Appointment', icon: 'edit_calendar', bg: '#e1edfb', color: '#1d4ed8', action: () => this.createAppointment() },
    { label: 'Register Patient', icon: 'group_add', bg: '#dcf5e3', color: '#15803d', action: () => this.openAddPatient() },
    { label: 'Discharge Patient', icon: 'logout', bg: '#fdebd6', color: '#c2610c', action: () => this.navigateTo('ipd') },
    { label: 'Collect Payment', icon: 'credit_card', bg: '#e1edfb', color: '#1d4ed8', action: () => this.navigateTo('revenue') },
  ];

  summary = [
    { label: 'Registrations', key: 'registrations', prefix: '' },
    { label: 'Appointments', key: 'opd', prefix: '' },
    { label: 'Inpatient Admissions', key: 'admissions', prefix: '' },
    { label: 'Discharges', key: 'discharges', prefix: '' },
    { label: 'Payments Collected', key: 'revenue', prefix: '$' },
  ];

  labStatus = [
    { key: 'labdone', label: 'Completed', color: '#22c55e' },
    { key: 'labprog', label: 'In Progress', color: '#2563eb' },
    { key: 'labpending', label: 'Pending', color: '#f59e0b' },
  ];

  get labTotal(): number {
    return this.labStatus.reduce((t, l) => t + Number(this.dstile?.[l.key] ?? 0), 0);
  }

  get donutGradient(): string {
    const total = this.labTotal;
    if (!total) return '#e5edf7';
    let acc = 0;
    const stops = this.labStatus.map(l => {
      const start = acc;
      acc += (Number(this.dstile?.[l.key] ?? 0) / total) * 100;
      return `${l.color} ${start}% ${acc}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }

  searchText = '';
  selectedMrn = '';
  private allPatients: PatientItem[] = [];
  patients: PatientItem[] = [];

  onSearch(text: string): void {
    this.searchText = text;
    const q = text.trim().toLowerCase();
    this.patients = !q
      ? this.allPatients.slice(0, 5)
      : this.allPatients.filter(p => p.name.toLowerCase().includes(q) || p.mrn.toLowerCase().includes(q));
  }

  selectPatient(p: PatientItem): void {
    this.selectedMrn = p.mrn;
  }

  payments: { receipt: string; patient: string; type: string; amount: number; time: string }[] = [];

  navigateTo(page: string): void {
    if (page === 'ipd') {
      this.router.navigate(['/inpatients'], {
        queryParams: { filter: '5' }
      });
      return;
    }

    const routes: Record<string, string> = {
      opd: '/appointments',
      externallaborders: '/laboratory',
      homecare: '/homecare',
      revenue: '/invoice',
       doctors: '/doctors'
    };

    const route = routes[page];

    if (route) {
      this.router.navigateByUrl(route);
    }
  }

  closeEdit(): void { this.isEdit = false; this.isAddPatient = false; }

  onDateSelected(date: string): void {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    this.currentDate = selectedDate;

    this.loadAppointments(selectedDate);
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${month}/${day}/${date.getFullYear()}`;
  }

  onPatientSaveSuccess(data: any) {
    const newPatientId = data?.[0];
    if (!newPatientId) { console.error('Patient ID not found:', data); return; }
    this.cdr.detectChanges();
  }

  createAppointment() { this.isAppointment = true; }

  openAddPatient(): void {
    this.isAddPatient = true;
    this.isEdit = true;
    this.edittitle = 'New Patient Registration';
    setTimeout(() => this.editoj()?.retrievedata('patient', 'Patient', 'xx', '0'));
  }

  openHomeCareService() { this.router.navigate(['/homecare']); }

  ngOnInit(): void {
    this.loadAppointments(this.currentDate);
  }

  loadAppointments(date: Date) {
    this.tv = [{ T: 'dk1', V: this.formatDate(date) }];
    this.srv.getdata('dash', this.tv)
      .pipe(catchError((err) => {
        this.srv.openDialog('Dashboard', 'e', err?.message ?? 'Failed to load Dashboard.');
        return throwError(() => err);
      }))
      .subscribe((r: any) => {
        this.dstile = r?.Data?.[0][0] ?? {};
        this.cdr.detectChanges();
      });
  }
}