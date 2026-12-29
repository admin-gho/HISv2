
import {
  Component,
  ChangeDetectorRef,
  inject,
  OnChanges,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../../../services/ghosrvs';
import { tags, ghoresult } from '../../../../../model/ghomodel';
import { catchError, finalize } from 'rxjs';
import { GhoIcon } from '../../../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../../../core/controls/ui/spinner';

export interface JourneyStep {
  id: number;
  title: string;
  time: string;
  user: string;
  completed: boolean;
}

@Component({
  selector: 'gho-appointment-journey',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoSpinner],
  templateUrl: './appointment-journey.html',
  styleUrls: ['./appointment-journey.css'],
})
export class GHOAppointmentJourneyComponent implements OnChanges {
  private srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  readonly appointmentId = input<any>(undefined);
  readonly patientID = input<any>(undefined);
  steps: JourneyStep[] = [];
  loading = false;
  res: ghoresult = new ghoresult();

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes['appointmentId'] || changes['patientID']) &&
      this.appointmentId() &&
      this.patientID()
    ) {
      this.loadAppointmentJourney();
    }
  }

  loadAppointmentJourney(): void {
    this.loading = true;
    this.steps = [];
    const tv: tags[] = [
      { T: 'dk1', V: this.appointmentId() },
      { T: 'dk2', V: this.patientID() },
      { T: 'c10', V: '1' },
    ];

    this.srv.getdata('appointmenttrack', tv).pipe(
      catchError((err) => {
        this.srv.openDialog(
          'Appointment Journey',
          'e',
          err?.message ?? 'Unable to load appointment journey'
        );
        throw err;
      }),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    ).subscribe((r: any) => {
      this.res = r;
      if (r.Status === 1) {
        const data = r.Data?.[0] ?? [];
        this.steps = data.map((item: any, index: number) => ({
          id: index,
          title: item.Item,
          time: item.OrderDate,
          user: item.Cmts,
          completed: item.Status === 1,
        }));
      } else {
        this.steps = [];
        this.srv.openDialog('Appointment Journey', 'w', r.Info);
      }
    });
  }
}
