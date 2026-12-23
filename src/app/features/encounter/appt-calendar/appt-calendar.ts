// =====================================================================
//  Appointment calendar  (standalone)
//  ---------------------------------------------------------------------
//  Month view with the number of appointments on each day.
//  Click a day  -> emits (dateSelected) with that date.
//
//  Use:
//    <app-appt-calendar [(selected)]="selectedDay" (dateSelected)="onDate($event)" />
//
//  Data: GHOService.getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1')
//        rows { ApptDate: '12/05/2026', count: 14 }
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, effect, inject, model, OnInit, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** One cell of the calendar. */
export interface CalDay {
  date: Date;
  day: number;        // 1..31
  inMonth: boolean;   // false = grey day from the previous/next month
  today: boolean;
  weekend: boolean;
  count: number;      // appointments on this day
}

@Component({
  selector: 'app-appt-calendar',
  imports: [DatePipe, GhoIcon],
  templateUrl: './appt-calendar.html',
  styleUrl: './appt-calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApptCalendar implements OnInit {

  private srv = inject(GHOService);

  // ---------------------------------------------------------------
  // Inputs / outputs
  // ---------------------------------------------------------------

  /** Selected day. Two-way:  [(selected)]="day"   or one-way:  [selected]="day" */
  readonly selected = model<Date>(startOfDay(new Date()));

  /** Fires when a day is clicked (also when "Today" is clicked). */
  readonly dateSelected = output<Date>();

  /** Fires when the shown month changes (gives the 1st of the month). */
  readonly monthChanged = output<Date>();

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  readonly month = signal(firstDayOfMonth(new Date()));             // month on screen
  readonly monthCounts = signal<Map<string, number>>(new Map());    // '2026-12-5' -> 14
  readonly loading = signal(false);

  // ---------------------------------------------------------------
  // Calendar cells
  // ---------------------------------------------------------------

  /** 42 cells (6 weeks), starting on a Monday. */
  readonly calendar = computed<CalDay[]>(() => {
    const firstOfMonth = this.month();
    const counts = this.monthCounts();
    const today = startOfDay(new Date());

    // getDay(): Sunday = 0 ... Saturday = 6 -> days to go back to reach Monday
    const daysBackToMonday = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(1 - daysBackToMonday);

    const cells: CalDay[] = [];
    for (let i = 0; i < 42; i++) {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + i);

      const inMonth = date.getMonth() === firstOfMonth.getMonth();
      cells.push({
        date: date,
        day: date.getDate(),
        inMonth: inMonth,
        today: sameDay(date, today),
        weekend: date.getDay() === 0 || date.getDay() === 6,
        count: inMonth ? (counts.get(dayKey(date)) ?? 0) : 0,
      });
    }
    return cells;
  });

  /** Busiest day of the month (for the badge shading). */
  readonly maxCount = computed(() => {
    let max = 1;
    for (const cell of this.calendar()) {
      if (cell.count > max) max = cell.count;
    }
    return max;
  });

  /** All appointments in the month. */
  readonly monthTotal = computed(() => {
    let total = 0;
    for (const count of this.monthCounts().values()) total += count;
    return total;
  });

  // ---------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------
  constructor() {
    // When the parent changes [selected] to a day in another month, show that month.
    effect(() => {
      const day = this.selected();
      untracked(() => this.setMonth(day));   // untracked: only "selected" should re-run this
    });
  }

  ngOnInit() {
    this.loadMonth();
  }

  // ---------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------

  /** Loads the appointment count for each day of the month on screen. Public: call it to refresh. */
  async loadMonth() {
    const monthToLoad = this.month();
    const tv: tags[] = [
      { T: 'dk1', V: mdy(monthToLoad) },
      { T: 'c10', V: '1' },
    ];

    this.loading.set(true);
    try {
      const result = await firstValueFrom(this.srv.getdata('doctorappointments', tv));
      if (monthToLoad !== this.month()) return;        // user changed month meanwhile

      const counts = new Map<string, number>();
      for (const row of findRows(result, 'count')) {   // { ApptDate: '12/05/2026', count: 14 }
        const date = parseMdy(row.ApptDate);
        if (date) counts.set(dayKey(date), num(row.count) ?? 0);
      }
      this.monthCounts.set(counts);
    } catch {
      this.monthCounts.set(new Map());                 // calendar just shows no counts
    } finally {
      this.loading.set(false);
    }
  }

  // ---------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------

  /** A day was clicked. */
  selectDay(cell: CalDay) {
    const day = startOfDay(cell.date);
    this.selected.set(day);
    if (!cell.inMonth) this.setMonth(day);   // grey day -> move to its month
    this.dateSelected.emit(day);
  }

  /** -1 = previous month, +1 = next month */
  shiftMonth(step: number) {
    const current = this.month();
    this.setMonth(new Date(current.getFullYear(), current.getMonth() + step, 1));
  }

  /** "Today" button: shows this month and selects today. */
  goToday() {
    const today = startOfDay(new Date());
    this.selected.set(today);
    this.setMonth(today);
    this.dateSelected.emit(today);
  }

  private setMonth(anyDateInMonth: Date) {
    const newMonth = firstDayOfMonth(anyDateInMonth);
    if (newMonth.getTime() === this.month().getTime()) return;
    this.month.set(newMonth);
    this.monthChanged.emit(newMonth);
    this.loadMonth();
  }

  // ---------------------------------------------------------------
  // Used by the html
  // ---------------------------------------------------------------

  isSelected(cell: CalDay): boolean {
    return sameDay(cell.date, this.selected());
  }

  /** Badge shade: 0 none ... 4 busiest. */
  level(cell: CalDay): number {
    if (cell.count === 0) return 0;
    return Math.min(4, Math.ceil((cell.count / this.maxCount()) * 4));
  }
}

// =====================================================================
// Helper functions (kept here so the component has no other imports)
// =====================================================================

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function firstDayOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** '2026-12-5' – key for the count map. */
function dayKey(date: Date): string {
  return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
}

/** Date -> 'MM/dd/yyyy' for the API. */
function mdy(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + date.getFullYear();
}

/** 'MM/dd/yyyy' -> Date, wrong text -> null. */
function parseMdy(value: unknown): Date | null {
  const match = String(value ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return null;
  const month = Number(match[1]) - 1;
  const date = new Date(Number(match[3]), month, Number(match[2]));
  return date.getMonth() === month ? date : null;
}

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Finds the result set that has this column (case ignored). */
function findRows(result: any, column: string): any[] {
  let data = result?.Data ?? result;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { return []; }
  }
  if (!Array.isArray(data) || data.length === 0) return [];

  const sets: any[][] = Array.isArray(data[0]) ? data : [data];
  const wanted = column.toLowerCase();
  for (const set of sets) {
    if (!Array.isArray(set) || set.length === 0) continue;
    const columns = Object.keys(set[0] ?? {}).map(k => k.toLowerCase());
    if (columns.includes(wanted)) return set;
  }
  return [];
}
