import { ChangeDetectorRef, Component, inject, OnChanges, OnInit, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, throwError } from 'rxjs';
import { tags, ghoresult } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../../core/controls/ui/spinner';

@Component({
  selector: 'schedule-calendar',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoSpinner],
  templateUrl: './schedulecalendar.html',
  styleUrls: ['./schedulecalendar.css'] // CHANGED: own stylesheet (was ../calendar.css, shared with other views)
})
export class ScheduleCalendar implements OnChanges, OnInit {
  jsstring: string = '';
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  srv = inject(GHOService);
  tv: tags[] = [];
  readonly drid = input<string>('0');
  res: ghoresult = new ghoresult();
  readonly selecteddate = input<string>("");
  readonly dayStart = input('06:00 AM');
  readonly dayEnd = input('11:30 PM');
  readonly stepMinutes = input(0);
  loading = false;
  loadingmsg: string = "";
  slots: any[] = [];
  drs: any[] = [];
  drson: any[] = [];
  booked: any[] = [];

  datadate: string = "";

  ngOnInit() {
    //this.get1();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selecteddate'] || changes['stepMinutes']) {
      this.get1();
      this.cdr.detectChanges();
    }
  }
  get1() {
    const selecteddate = this.selecteddate();
    if (selecteddate == "") {
      this.slots = [];
      this.drs = [];
      this.drson = [];
      this.booked = [];
      return;
    }
    //if ((this.selecteddate == this.datadate) && (this.stepMinutes ){
    // return;
    // }
    this.datadate = selecteddate;
    this.loading = true;
    this.slots = [];

    this.tv = [];
    this.tv.push({ T: 'dk1', V: selecteddate });
    this.tv.push({ T: 'dk2', V: this.stepMinutes().toString() });
    this.tv.push({ T: 'c10', V: '2' });
    this.loadingmsg = "Loding schedule ..";
    this.srv
      .getdata('dwsch', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Schedule',
            'e',
            err?.message ?? 'Failed to load Schedule Info.'
          );
          return throwError(() => err);
        }),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe((r) => {
        this.res = r;

        if (r.Status == 1) {
          this.loadingmsg = "Loding schedule for the day";
          this.slots = r.Data[0] ?? [];
          this.drs = r.Data[1] ?? [];
          this.drson = r.Data[2] ?? [];
          this.booked = r.Data[3] ?? [];
          this.loadingmsg = "";
          this.cdr.detectChanges();
        } else {
          this.slots = [];
          this.drs = [];
          this.drson = [];
          this.booked = [];
          this.loadingmsg = "";
          this.srv.openDialog('Doctor Schedule', 'w', this.res.Info);
        }
      });
  }

  existsInSchedule(dr: number, tFrom: string): number {
    const found = (this.drson ?? []).some(
      entry => entry.dr === dr && entry.Tfrom === tFrom
    );
    return found ? 1 : 0;
  }

  filterByDrAndScheduleId(dr: number, tfrom: number, tto: number): any[] {
    return (this.booked ?? []).filter(
      row => row.dr === dr &&
        row.ScheduleID >= tfrom && row.ScheduleID < tto
    );
  }

  onAppointmentRowClick(row: any): void {
    if (!row || !row.ID) {
      return;
    }

    const role = (sessionStorage.getItem('role') ?? '').toUpperCase();

    if (role === 'D') {
      const appointmentId = row.ID.toString();
      sessionStorage.setItem('appointmentId', appointmentId);
      this.router.navigate(['/appointments'], {
        queryParams: { appointmentId }
      });
    } else {
      const patientId = row.PatientID?.toString();
      if (!patientId) {
        return;
      }
      sessionStorage.setItem('patientId', patientId);
      this.router.navigate(['/patients'], {
        queryParams: { patientId }
      });
    }
  }
  timeSlotRows: string[] = [];
  private static readonly PALETTE = [
    '#1e6fd9',
    '#0f9d58',
    '#e8702a',
    '#9c27b0',
    '#d81b60',
    '#00897b',
    '#c62828',
    '#6d4c41'
  ];

}