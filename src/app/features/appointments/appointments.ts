import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';


import { GHOUtitity } from '../../services/utilities';
import { GHOService } from '../../services/ghosrvs';
import { tags } from '../../model/ghomodel';
import { catchError, throwError } from 'rxjs';
import { ApptBooking } from './appointmentbooking/booking';
import { DoctorSchedule } from './doctorappointments/doctorschedule';
import { ActivatedRoute, Router } from '@angular/router';
import { DoctorConsultations } from './doctor-consultation/doctor-consultation';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../core/controls/ui/tabs';

@Component({
  selector: 'appointments',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoTabs, GhoTab, GhoTabLabel, ApptBooking, DoctorSchedule, DoctorConsultations],
  templateUrl: './appointments.html',
  styleUrls: ['./appointments.css'],
})
export class Appointments {
  srv = inject(GHOService);
  tv: tags[] = [];
  idx: number = 0;
  selectedDate = new Date();
  selectedStatus = 'total';
  refreshHandle = 0;
  userRole = this.srv.role;
  visitDate = new Date();
  appointmentList: any = {};
  appointmentData: any[] = [];
  appointmentId: string | null = null;
  patientId: any = 'c57cf535d3ec47a998a50eaf96fc0eb3';
  private utl = inject(GHOUtitity);
  private cdr = inject(ChangeDetectorRef);
  isAppointment: boolean = false;
  isAppointmentJourney = false;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  isConsultationLoading = false;

  openJourney() {
    this.isAppointmentJourney = true;
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const queryAppointmentId = params.get('appointmentId');

      const selectedId =
        queryAppointmentId ||
        sessionStorage.getItem('appointmentId');

      if (selectedId && selectedId !== '0') {
        this.appointmentId = selectedId;
        this.idx = 1;

        sessionStorage.removeItem('appointmentId');

        if (queryAppointmentId) {
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {},
            replaceUrl: true
          });
        }

        this.cdr.detectChanges();
      }
    });

    if (this.userRole === 'A') {
      this.loadAppointments(this.visitDate);
    } else if (this.userRole === 'D') {
      this.getDoctorAppointments(this.visitDate);
    } else {
    }
  }

  aptselected(r: any) {
    const newAppointmentId =
      typeof r === 'object' && r !== null
        ? r.ID ?? r.apptid ?? r.i ?? r.id
        : r;

    if (
      newAppointmentId === null ||
      newAppointmentId === undefined ||
      newAppointmentId === '' ||
      newAppointmentId === '0' ||
      newAppointmentId === 0
    ) {
      console.log('Appointment ID missing:', r);
      return;
    }

    this.appointmentId = String(newAppointmentId);
    this.idx = 1;
    this.cdr.detectChanges();
  }

  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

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
      T: 'c1',
      V: 'A',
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
        } else {
          this.appointmentData = [];
        }
        this.cdr.detectChanges();
      });
  }

  getDoctorAppointments(date: Date) {
    if (!date) return ;
    const formattedDate = this.formatDate(date);
    this.tv = [];
    this.tv.push({
      T: 'dk1',
      V: ''
    });
    this.tv.push({
      T: 'dk2',
      V: formattedDate,
    });
    this.tv.push({
      T: 'c1',
      V: 'D',
    });
    this.tv.push({
      T: 'c10',
      V: '3',
    });

    this.srv
      .getdata('doctorappointments', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Appointments', 'e', err?.message ?? 'Failed to load appointments.');
          return throwError(() => err);
        }),
      )
      .subscribe((r: any) => {
        this.appointmentList = r ?? {};
        console.log(this.appointmentList)

        if (
          this.appointmentList?.Data &&
          Array.isArray(this.appointmentList.Data) &&
          this.appointmentList.Data.length > 0
        ) {
          this.appointmentData = this.appointmentList.Data[0];
        } else {
          this.appointmentData = [];
        }
        this.cdr.detectChanges();
      });
  }

  createAppointment() {
    this.isAppointment = true;
  }
}
