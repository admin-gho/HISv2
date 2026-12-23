import { Component, OnChanges, SimpleChanges, ChangeDetectorRef, inject, input } from '@angular/core';

import { GHOService } from '../../services/ghosrvs';
import { tags } from '../../model/ghomodel';
import { catchError, throwError } from 'rxjs';
import { DataTableComponent, TableCellDirective } from '../../core/controls/app-table-component/app-table-component';
import { Router } from '@angular/router';

@Component({
  selector: 'app-doctor-availability',
  imports: [DataTableComponent, TableCellDirective],
  templateUrl: './doctor-availability.html',
  styleUrl: './doctor-availability.scss',
})
export class DoctorAvailability implements OnChanges {

  readonly selectedDate = input<Date>(new Date());

  private srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);

  doctorsOnCall: any[] = [];
  doctorsOutOfOffice: any[] = [];

  readonly hiddenKeys = ['DoctorID', 'PhotoUrl'];
  readonly columnOverrides = { DoctorName: { header: 'Doctor' } };
  readonly failedImages = new Set<string>();

  loading = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedDate'] && this.selectedDate()) {
      this.getDoctorAvailability();
    }
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');

    return `${month}/${day}/${date.getFullYear()}`;
  }

  getDoctorAvailability(): void {
    const tv: tags[] = [
      { T: 'dk1', V: this.formatDate(this.selectedDate()) },
      { T: 'c10', V: '1' },
      { T: 'c20', V: 'dashboard' }
    ];

    this.loading = true;

    this.srv.getdata('dash', tv)
      .pipe(
        catchError((err) => {
          this.loading = false;
          this.srv.openDialog(
            'Doctor Availability',
            'e',
            err?.message ?? 'Failed to load doctor availability.'
          );
          return throwError(() => err);
        })
      )
      .subscribe((r: any) => {
        this.doctorsOnCall = r?.Data?.[0] ?? [];
        this.doctorsOutOfOffice = r?.Data?.[1] ?? [];

        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  /** "Veena Suresh" -> "VS", "Subeena" -> "S" */
  initials(name: string | null): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    const last = words.length > 1 ? words[words.length - 1][0] : '';
    return (words[0][0] + last).toUpperCase();
  }

  clear(): void {
    this.doctorsOnCall = [];
    this.doctorsOutOfOffice = [];
  }

 openDoctor(row: any): void {
  if (!row?.DoctorID) return;
  this.router.navigate(['/doctors'], { queryParams: { doctorId: row.DoctorID } });
}
}