import {
  ChangeDetectorRef,
  Component,
  inject,
  input,
  OnChanges,
  OnInit,
  SimpleChanges,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface Shift {
  id: number;
  day: string;
  start: string;
  end: string;
  hoursDisplay: string;
  workCategory: string;
}

interface PresaveEvent {
  data: any;
  resolve: (result: boolean) => void;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const DAY_ABBR: Record<string, string> = {
  Sunday: 'Sun',
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
};

const SHIFTS_TAG = 'workhours';

@Component({
  selector: 'app-work-schedules',
  standalone: true,
  imports: [CommonModule, GhoIcon, GHODataWindow],
  templateUrl: './work-schedules.html',
  styleUrls: ['../shared/gho-ui.css', './work-schedules.scss'],
})
export class WorkSchedulesComponent implements OnInit, OnChanges {
  readonly DAYS = DAYS;

  constructor(private cdr: ChangeDetectorRef) {}

  srv = inject(GHOService);
  utl = inject(GHOUtitity);

  employeeId = input<string>('0');
  handle = input<number>(0);

  shifts: Shift[] = [];
  /** Shifts per day (sorted), rebuilt after each load / delete. */
  byDay: Record<string, Shift[]> = {};
  loading = false;
  /** Shift waiting for a second click to delete. */
  confirmId: number | null = null;
  deletingId: number | null = null;
  readonly todayAbbr = DAYS[(new Date().getDay() + 6) % 7];

  editoj = viewChild<GHODataWindow>('editoj');
  isEdit: boolean = false;
  edittitle: string = '';
  editkey: string = '0';

  ngOnInit() {
    this.loadShifts();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['handle'] && !changes['handle'].firstChange) {
      this.loadShifts();
    }
  }

  async loadShifts() {
    if (!this.employeeId() || this.employeeId() === '0') {
      this.shifts = [];
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    const listObs = await this.utl.list(this.employeeId(), SHIFTS_TAG, '');

    listObs.subscribe({
      next: (r: any) => {
        const rows = r?.[0] ?? [];

        this.shifts = rows.map((row: any) => {
          const hoursStr: string =
            row['Hours'] ?? row['hours'] ?? '';

          const parts = hoursStr
            .split(/[-–]/)
            .map((p: string) => p.trim());

          const rawStart = parts[0] ?? '';
          const rawEnd = parts[1] ?? '';

          const rawDay: string =
            row['Day ID'] ?? row['day'] ?? '';

          return {
            id: Number(row['ID'] ?? row['id'] ?? 0),
            day: DAY_ABBR[rawDay] ?? rawDay,
            start: row['start'] ?? row['Start'] ?? rawStart,
            end: row['end'] ?? row['End'] ?? rawEnd,
            hoursDisplay: hoursStr,
            workCategory:
              row['Work Category'] ??
              row['workCategory'] ??
              '',
          };
        });

        this.byDay = this.shiftsByDay();
        this.loading = false;
        this.cdr.detectChanges();
      },

      error: (err: any) => {
        this.shifts = [];
        this.byDay = this.shiftsByDay();
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  /** Minutes worked on one day. */
  dayMinutes(day: string): number {
    return (this.byDay[day] ?? []).reduce((m, s) => m + Math.max(0, this.timeToMinutes(s.end) - this.timeToMinutes(s.start)), 0);
  }

  get workingDays(): number { return DAYS.filter(d => (this.byDay[d] ?? []).length).length; }

  // ---------- display helpers (used only by the template) ----------

  /** Breaks are shown on the schedule but not counted as working time. */
  isBreak(s: Shift): boolean { return /^\s*break\b/i.test(s.workCategory ?? ''); }

  get workShifts(): Shift[] { return this.shifts.filter(s => !this.isBreak(s)); }

  /** Working minutes without breaks; pass a day for one day, or nothing for the week. */
  workMinutes(day?: string): number {
    return this.workShifts
      .filter(s => !day || s.day === day)
      .reduce((m, s) => m + Math.max(0, this.timeToMinutes(s.end) - this.timeToMinutes(s.start)), 0);
  }

  /** The saved entry that overlaps the most others on its day, or null when there is no overlap. */
  get conflict(): { shift: Shift; count: number } | null {
    let worst: { shift: Shift; count: number } | null = null;
    for (const a of this.shifts) {
      const count = this.shifts.filter(b =>
        b.id !== a.id && b.day === a.day &&
        this.timeToMinutes(a.start) < this.timeToMinutes(b.end) &&
        this.timeToMinutes(b.start) < this.timeToMinutes(a.end)).length;
      if (count > (worst?.count ?? 0)) worst = { shift: a, count };
    }
    return worst;
  }

  /** Mon -> Monday */
  fullDay(abbr: string): string { return Object.keys(DAY_ABBR).find(d => DAY_ABBR[d] === abbr) ?? abbr; }

  /** Colour name for a category; unknown categories get a stable colour from categoryTone(). */
  toneName(c: string): string {
    const n = (c ?? '').toLowerCase();
    if (/^\s*break\b/.test(n)) return 'grey';
    if (n.includes('on call')) return 'teal';
    if (n.includes('round')) return 'green';
    if (n.includes('surgery')) return 'pink';
    if (n.includes('home visit')) return 'blue';
    if (n.includes('regular')) return 'purple';
    return ['teal', 'green', 'pink', 'blue', 'purple'][this.categoryTone(c) % 5];
  }

  /** Stable colour per work category. */
  categoryTone(c: string): number {
    let h = 0;
    for (const ch of String(c ?? '')) h = (h * 31 + ch.charCodeAt(0)) % 6;
    return h;
  }

  shiftsByDay(): Record<string, Shift[]> {
    const map: Record<string, Shift[]> = {};

    for (const d of DAYS) {
      map[d] = [];
    }

    for (const s of this.shifts) {
      if (map[s.day]) {
        map[s.day].push(s);
      }
    }

    for (const day of Object.keys(map)) {
      map[day].sort(
        (a, b) =>
          this.timeToMinutes(a.start) -
          this.timeToMinutes(b.start)
      );
    }

    return map;
  }

  weeklyMinutes(): number {
    let mins = 0;

    for (const s of this.shifts) {
      mins += Math.max(
        0,
        this.timeToMinutes(s.end) -
          this.timeToMinutes(s.start)
      );
    }

    return mins;
  }

  timeToMinutes(t: string): number {
    if (!t) return 0;

    const ampmMatch = t.match(
      /(\d{1,2}):(\d{2})\s*([AP]M)/i
    );

    if (ampmMatch) {
      let h = Number(ampmMatch[1]);
      const m = Number(ampmMatch[2]);
      const period = ampmMatch[3].toUpperCase();

      if (period === 'PM' && h !== 12) {
        h += 12;
      }

      if (period === 'AM' && h === 12) {
        h = 0;
      }

      return h * 60 + m;
    }

    const [h, m] = t.split(':').map(Number);

    return (h || 0) * 60 + (m || 0);
  }

  formatMinutes(mins: number): string {
    if (mins <= 0) return '0h';

    const h = Math.floor(mins / 60);
    const m = mins % 60;

    return m === 0
      ? `${h}h`
      : `${h}h ${m}m`;
  }

  formatHours(start: string, end: string): string {
    return this.formatMinutes(
      Math.max(
        0,
        this.timeToMinutes(end) -
          this.timeToMinutes(start)
      )
    );
  }

  openAddShift(day?: string): void {
    this.editkey = '0';
    this.edittitle = day
      ? `Add shift (${day})`
      : 'Add shift';

    this.isEdit = true;

    this.editoj()?.retrievedata(
      SHIFTS_TAG,
      this.edittitle,
      this.editkey,
      this.employeeId()
    );
  }

  openEditShift(shift: Shift): void {
    this.editkey = shift.id.toString();
    this.edittitle = 'Edit shift';
    this.isEdit = true;

    this.editoj()?.retrievedata(
      SHIFTS_TAG,
      this.edittitle,
      this.editkey,
      this.employeeId()
    );
  }

  onCloseEdit(): void {
    this.isEdit = false;
  }

  onSaveSuccess(d: [string, string]): void {
    this.isEdit = false;

    if (d[1] === SHIFTS_TAG) {
      this.loadShifts();
    }
  }

  /** First click asks to confirm; second click deletes. The shift is removed only after the server confirms. */
  removeShift(id: number) {
    if (!id || this.deletingId !== null) return;
    if (this.confirmId !== id) {
      this.confirmId = id;
      setTimeout(() => { if (this.confirmId === id) { this.confirmId = null; this.cdr.detectChanges(); } }, 4000);
      return;
    }
    this.confirmId = null;
    this.deletingId = id;

    this.utl.del(id.toString(), SHIFTS_TAG).subscribe({
      next: () => {
        this.deletingId = null;
        this.shifts = this.shifts.filter((s) => s.id !== id);
        this.byDay = this.shiftsByDay();
        this.cdr.detectChanges();
      },
      error: () => {
        this.deletingId = null;
        this.srv.openDialog('Work schedule', 'e', 'Could not delete the shift. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  onPresave(e: PresaveEvent): void {
    const ds: any[] = e?.data?.ds ?? [];

    const findField = (name: string) =>
      ds.find((f) => f?.['n'] === name);

    const dayField = findField('Day ID');
    const startHourField = findField('Start Hour');
    const startAmpmField = findField('Start AMPM');
    const endHourField = findField('End Hour');
    const endAmpmField = findField('End AMPM');

    const dayName: string =
      dayField?.['txt'] ?? '';

    const day =
      DAY_ABBR[dayName] ?? dayName;

    const start = this.combineTime(
      startHourField?.['v'],
      startAmpmField?.['v']
    );

    const end = this.combineTime(
      endHourField?.['v'],
      endAmpmField?.['v']
    );

    if (!day || !start || !end) {
      e.resolve(true);
      return;
    }

    let newStart =
      this.timeToMinutes(start);

    const newEnd =
      this.timeToMinutes(end);

    const currentId =
      Number(this.editkey);

    /*
     * ---------------------------------------------------------
     * AUTOMATIC 15 MINUTE ADJUSTMENT
     * ---------------------------------------------------------
     *
     * Existing:
     * 08:00 AM - 11:00 AM
     *
     * User enters:
     * 11:00 AM - 02:00 PM
     *
     * Automatically changes to:
     * 11:15 AM - 02:00 PM
     *
     * IMPORTANT:
     * This happens ONLY when an existing shift ends
     * exactly at the new shift's start time.
     *
     * If there is no shift ending at 11:00 AM,
     * 11:00 AM remains 11:00 AM.
     */

    const BUFFER_MINUTES = 15;

    const previousShift = this.shifts.find((s) => {
      if (s.id === currentId) {
        return false;
      }

      if (s.day !== day) {
        return false;
      }

      const existingEnd =
        this.timeToMinutes(s.end);

      return existingEnd === newStart;
    });

    if (previousShift) {
      newStart += BUFFER_MINUTES;

      /*
       * Convert minutes back to 12-hour time.
       */
      let adjustedHour =
        Math.floor(newStart / 60);

      const adjustedMinute =
        newStart % 60;

      const adjustedAmpm =
        adjustedHour >= 12
          ? 'PM'
          : 'AM';

      if (adjustedHour === 0) {
        adjustedHour = 12;
      } else if (adjustedHour > 12) {
        adjustedHour -= 12;
      }

      const adjustedHourValue =
        `${adjustedHour}:${adjustedMinute
          .toString()
          .padStart(2, '0')}`;

      /*
       * Update the DataWindow fields.
       * This means the value actually saved will be
       * 11:15 AM instead of 11:00 AM.
       */
      if (startHourField) {
        startHourField['v'] =
          adjustedHourValue;

        if (
          startHourField['txt'] !== undefined
        ) {
          startHourField['txt'] =
            adjustedHourValue;
        }
      }

      if (startAmpmField) {
        startAmpmField['v'] =
          adjustedAmpm;

        if (
          startAmpmField['txt'] !== undefined
        ) {
          startAmpmField['txt'] =
            adjustedAmpm;
        }
      }

      /*
       * Recalculate start after adjustment.
       */
      newStart =
        this.timeToMinutes(
          `${adjustedHourValue} ${adjustedAmpm}`
        );
    }

    /*
     * ---------------------------------------------------------
     * NORMAL OVERLAP VALIDATION
     * ---------------------------------------------------------
     *
     * After the automatic adjustment above, check whether
     * the shift actually overlaps another shift.
     */

    const conflict = this.shifts.find((s) => {
      if (s.id === currentId) {
        return false;
      }

      if (s.day !== day) {
        return false;
      }

      const existingStart =
        this.timeToMinutes(s.start);

      const existingEnd =
        this.timeToMinutes(s.end);

      const isDuplicate =
        existingStart === newStart &&
        existingEnd === newEnd;

      const isOverlap =
        newStart < existingEnd &&
        existingStart < newEnd;

      return isDuplicate || isOverlap;
    });

    if (conflict) {
      const conflictMsg =
        `This shift overlaps with an existing ${day} shift ` +
        `(${conflict.hoursDisplay || conflict.start + '\u2013' + conflict.end}).`;

      const originalOpenDialog =
        this.srv.openDialog.bind(this.srv);

      this.srv.openDialog = ((
        tag: string,
        type: string,
        msg: string
      ) => {
        this.srv.openDialog =
          originalOpenDialog;

        return originalOpenDialog(
          tag,
          type,
          msg === 'Presave Failed.'
            ? conflictMsg
            : msg
        );
      }) as any;

      e.resolve(false);
      return;
    }

    e.resolve(true);
  }

  private combineTime(
    hour: string | undefined,
    ampm: string | undefined
  ): string {
    if (!hour) return '';

    return ampm
      ? `${hour} ${ampm}`
      : hour;
  }

  private matchesField(
    f: any,
    keywords: string[]
  ): boolean {
    const name = String(
      f?.['n'] ??
      f?.['i'] ??
      ''
    ).toLowerCase();

    return keywords.some(
      (k) => name.includes(k)
    );
  }
}