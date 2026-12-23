import {
  ChangeDetectorRef,
  Component,
  inject,
  OnChanges,
  OnInit,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';


import { GHODataTable } from '../../../core/controls/table/table';
import { Consultations } from '../consultation/consultation';
import { GhoDatePickerComponent } from '../../../core/controls/calendar/gho-date-picker';
import { GHOUtitity } from '../../../services/utilities';
import { GHOAppointmentJourneyComponent } from '../consultation/components/appointment-journey/appointment-journey';
import { GHOAiDiagnosisReportComponent } from '../consultation/components/ai-diagnosis/ai-diagnosis-report';
import { GHOService } from '../../../services/ghosrvs';
import { ghoresult, tags } from '../../../model/ghomodel';
import { catchError, throwError } from 'rxjs';

@Component({
  selector: 'doctorinfo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: `./doctorinfo.html`,
  styleUrls: ['./doctorinfo.css'],
})
export class DoctorInfo implements OnInit, OnChanges {
  srv = inject(GHOService);
  tv: tags[] = [];
  readonly drid = input<string>('0');
  ds: any[] = [];
  res: ghoresult = new ghoresult();
  private cdr = inject(ChangeDetectorRef);
  ngOnInit() {
    this.get();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['drid'] && !changes['drid'].firstChange) {
      this.get();
    }
  }
  get() {
    const drid = this.drid();
    if (drid === undefined || drid === null || drid == '0' || drid == '') {
      this.ds = [];
      return;
    }

    this.tv = [];
    this.tv.push({ T: 'dk1', V: drid });
    this.tv.push({ T: 'dk2', V: '2' });
    this.tv.push({ T: 'c10', V: '10' });
    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Doctor Info', 'e', err?.message ?? 'Failed to load Doctor Info.');
          return throwError(() => err);
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data[0][0];
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Doctor Info', 'w', this.res.Info);
        }
      });
  }
}
