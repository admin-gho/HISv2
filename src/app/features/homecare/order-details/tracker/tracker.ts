
import { CommonModule } from '@angular/common';
import { Component, Output, EventEmitter, input } from '@angular/core';
import { tags } from '../../../../model/ghomodel';
import { catchError, of } from 'rxjs';
import { GHOService } from '../../../../services/ghosrvs';
import { GhoIcon } from '../../../../core/controls/ui/icon';

export interface TrackingEvent {
  index: number;
  title: string;
  timestamp: string;
  performedBy: string;
  completed?: boolean;
}

@Component({
  selector: 'app-tracker',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './tracker.html',
  styleUrls: ['./tracker.scss']
})
export class Tracker {
  readonly events = input<TrackingEvent[]>([]);
  readonly subtitle = input('Complete service activity');
  readonly requestId = input<string>();

  @Output() reassign = new EventEmitter<void>();

  errorMessage = '';

  constructor(private srv: GHOService) {}

  get eventsCountLabel(): string {
    const count = this.events().length;
    return `${count} Event${count === 1 ? '' : 's'}`;
  }

  get canReassign(): boolean {
    const lastEvent = this.events()[this.events().length - 1];
    const action = lastEvent?.title?.toLowerCase() ?? '';

    return action.includes('provider rejected');
  }

  onReassign(): void {
    this.reassign.emit();
  }

  onMarkAsCompleted(): void {
    const tv: tags[] = [
      { T: 'dk1', V: this.requestId() },
      { T: 'c8', V: '13' },
      { T: 'c10', V: '2' }
    ];

    this.srv
      .getdata('hcare_', tv)
      .pipe(
        catchError((err) => {
          console.error('Mark as completed API error:', err);

          this.errorMessage =
            'Unable to mark the appointment as completed.';

          this.srv.openDialog(
            'Home Care',
            'e',
            this.errorMessage
          );

          return of(null);
        })
      )
      .subscribe((response) => {
        if (response !== null) {
          this.srv.openDialog(
            'Home Care',
            's',
            'Appointment marked as completed.'
          );
        }
      });
  }
}
