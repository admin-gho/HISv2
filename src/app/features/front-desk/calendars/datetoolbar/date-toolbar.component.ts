import { Component, EventEmitter, Output, signal, input, linkedSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../../core/controls/ui/date-pop';

export type IntervalMinutes = 15 | 30 | 60;
export type ViewMode = 'daily' | 'week' | 'month' | 'grid';

export interface ScheduleSelection {
  selectedDate: Date;
  intervalMinutes: IntervalMinutes;
}

@Component({
  selector: 'app-date-toolbar',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, GhoDatePop],
  templateUrl: './date-toolbar.component.html',
  styleUrls: ['./date-toolbar.component.css']
})
export class DateToolbarComponent {

  readonly calOpen = signal(false);

  /** Currently selected date */
  readonly selectedDateInput = input<Date>(new Date(), { alias: 'selectedDate' });
  /** Starts from the input; this component can change it. */
  readonly selectedDate = linkedSignal(() => this.selectedDateInput());
  @Output() selectedDateChange = new EventEmitter<Date>();

  /** Slot interval, in minutes */
  readonly intervalMinutesInput = input<IntervalMinutes>(30, { alias: 'intervalMinutes' });
  /** Starts from the input; this component can change it. */
  readonly intervalMinutes = linkedSignal(() => this.intervalMinutesInput());
  @Output() intervalMinutesChange = new EventEmitter<IntervalMinutes>();

  /** Currently selected view (single-select — clicking a button swaps the active one) */
  readonly selectedViewInput = input<ViewMode>('daily', { alias: 'selectedView' });
  /** Starts from the input; this component can change it. */
  readonly selectedView = linkedSignal(() => this.selectedViewInput());
  @Output() selectedViewChange = new EventEmitter<ViewMode>();

  /** Fires with both values together whenever the date OR the interval changes */
  @Output() scheduleSelectionChange = new EventEmitter<ScheduleSelection>();

  readonly intervalOptions: IntervalMinutes[] = [60, 30, 15];
  readonly viewOptions: { key: ViewMode; label: string; icon: string }[] = [
    { key: 'daily', label: 'Daily', icon: 'today' },
    { key: 'week', label: 'Week', icon: 'view_week' },
    { key: 'month', label: 'Month', icon: 'calendar_month' },
    { key: 'grid', label: 'Grid', icon: 'list' }
  ];

  /**
   * Label shown next to the arrows — changes shape with the active view:
   *  - daily: "Sun, Oct 4, 2026"
   *  - week:  "Sep 28 – Oct 4, 2026"  (the 7-day range containing selectedDate)
   *  - month: "October 2026"
   */
  get formattedDate(): string {
    if (this.selectedView() === 'month') {
      return this.selectedDate().toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric'
      });
    }

    if (this.selectedView() === 'week') {
      const start = this.startOfWeek(this.selectedDate());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const sameMonth = start.getMonth() === end.getMonth();
      const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const endStr = end.toLocaleDateString(
        undefined,
        sameMonth
          ? { day: 'numeric', year: 'numeric' }
          : { month: 'short', day: 'numeric', year: 'numeric' }
      );
      return `${startStr} – ${endStr}`;
    }

    // daily
    return this.selectedDate().toLocaleDateString(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  /** Sunday-start of the week containing the given date */
  private startOfWeek(date: Date): Date {
    const start = new Date(date);
    start.setDate(date.getDate() - date.getDay());
    return start;
  }

  /** Steps the date back/forward. Step size follows the widest checked view. */
  goToPrevious(): void {
    this.shiftDate(-1);
  }

  goToNext(): void {
    this.shiftDate(1);
  }

  private shiftDate(direction: 1 | -1): void {
    const next = new Date(this.selectedDate());

    if (this.selectedView() === 'month') {
      next.setMonth(next.getMonth() + direction);
    } else if (this.selectedView() === 'week') {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setDate(next.getDate() + direction);
    }

    this.selectedDate.set(next);
    this.selectedDateChange.emit(this.selectedDate());
    this.emitScheduleSelection();
  }

  onIntervalChange(value: IntervalMinutes): void {
    this.intervalMinutes.set(value);
    //this.intervalMinutesChange.emit(value);
    this.emitScheduleSelection();
  }

  onViewSelect(key: ViewMode): void {
    this.selectedView.set(key);
    this.selectedViewChange.emit(key);
  }

  /** A day was picked in the calendar */
  onDatePicked(date: Date | null): void {
    if (!date) return;
    this.selectedDate.set(date);
    this.selectedDateChange.emit(this.selectedDate());
    this.emitScheduleSelection();
  }

  private emitScheduleSelection(): void {
    this.scheduleSelectionChange.emit({
      selectedDate: this.selectedDate(),
      intervalMinutes: this.intervalMinutes()
    });
  }
}
