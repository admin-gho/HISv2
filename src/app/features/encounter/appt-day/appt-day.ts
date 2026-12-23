// =====================================================================
//  Appointment day view  (standalone)
//  ---------------------------------------------------------------------
//  One day as time slots (e.g. every 30 minutes):
//    - left  : the time, with a badge under it = number of appointments in that slot
//    - right : one tile per appointment (name, age/sex, status), side by side
//  Click a tile        -> (apptClick)
//  Click an empty slot -> (slotClick) with the date and 'HH:mm' (e.g. to book)
//
//  Use – the parent gives the data:
//    <app-appt-day [date]="day" [data]="rows" (dateChange)="loadRows($event)" (apptClick)="open($event)" />
//
//  Use – the component loads the data itself (leave [data] out):
//    <app-appt-day [(date)]="day" (apptClick)="open($event)" (slotClick)="book($event)" />
//
//  Self-load: GHOService.getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.1')
//  Rows (either way): Id, status, timeLabel, name, ageSex, ...
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, model, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { Appt, ApptStatus, findRows, mdy, sameDay, sortByTime, startOfDay, toAppt } from '../appt-list/appt-list.model';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** One row of the day: a time and the appointments that start in it. */
export interface TimeSlot {
  time: string;       // 'HH:mm' (24h) – '' for appointments without a time
  label: string;      // '9:30 AM'
  appts: Appt[];
  isNow: boolean;     // the slot we are in right now (today only)
}

/** Sent by (slotClick). */
export interface SlotClick {
  date: Date;
  time: string;       // 'HH:mm'
}

@Component({
  selector: 'app-appt-day',
  imports: [DatePipe, GhoIcon],
  templateUrl: './appt-day.html',
  styleUrl: './appt-day.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApptDay {

  private srv = inject(GHOService);
  private host = inject(ElementRef<HTMLElement>);

  // ---------------------------------------------------------------
  // Inputs / outputs
  // ---------------------------------------------------------------

  /**
   * Day to show.   [date]="day"
   * The arrows and "Today" change it and fire (dateChange) – or use [(date)]="day" for two-way.
   */
  readonly date = model<Date>(startOfDay(new Date()));

  /**
   * Appointment rows from the parent (database rows or Appt objects).
   * Leave it out (null) and the component loads the day itself.
   */
  readonly data = input<any[] | null>(null);

  /** Parent can show the progress bar while it loads [data]. */
  readonly busy = input(false);

  /** Inside another card (e.g. the list's Calendar tab): no border, no date header. */
  readonly embedded = input(false);

  /** Minutes per slot: 15, 20, 30 or 60. */
  readonly slotMinutes = input(30);

  /** Working hours shown even when empty. Appointments outside them still appear. */
  readonly startHour = input(8);
  readonly endHour = input(18);

  /** A tile was clicked. */
  readonly apptClick = output<Appt>();

  /** An empty slot (or the + in a slot) was clicked. */
  readonly slotClick = output<SlotClick>();

  /** Rows after each self-load (not used when [data] is given). */
  readonly loaded = output<Appt[]>();

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  private readonly selfRows = signal<Appt[]>([]);   // rows loaded by the component itself
  private readonly selfLoading = signal(false);

  /** Rows shown: from [data] when given, otherwise the self-loaded rows. */
  readonly appts = computed<Appt[]>(() => {
    const given = this.data();
    if (Array.isArray(given)) {
      return given.map(toAppt);        // works for raw DB rows and for Appt objects
    }
    return this.selfRows();
  });

  /** Progress bar: parent busy or self-loading. */
  readonly loading = computed(() => this.busy() || this.selfLoading());
  readonly error = signal('');
  readonly onlyBooked = signal(false);   // "Booked slots only" switch
  readonly now = signal(new Date());

  // ---------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------

  readonly isToday = computed(() => sameDay(this.date(), this.now()));

  /** Booked = all except Cancelled. */
  readonly booked = computed(() => this.appts().filter(a => a.status !== 'Cancelled').length);

  /** The day split into slots, each with its appointments. */
  readonly slots = computed<TimeSlot[]>(() => {
    const size = this.slotMinutes();
    const list = sortByTime(this.appts());

    // 1) put each appointment in its slot:  '09:40' with 30-min slots -> '09:30'
    const bySlot = new Map<string, Appt[]>();
    const noTime: Appt[] = [];
    for (const appt of list) {
      if (!appt.time) { noTime.push(appt); continue; }
      const key = slotStart(appt.time, size);
      if (!bySlot.has(key)) bySlot.set(key, []);
      bySlot.get(key)!.push(appt);
    }

    // 2) first and last slot: working hours, widened if an appointment is outside them
    let first = this.startHour() * 60;
    let last = this.endHour() * 60 - size;
    for (const key of bySlot.keys()) {
      const minutes = toMinutes(key);
      if (minutes < first) first = minutes;
      if (minutes > last) last = minutes;
    }

    // 3) build the rows
    const nowKey = this.isToday() ? slotStart(hhmmOf(this.now()), size) : '';
    const rows: TimeSlot[] = [];

    if (noTime.length > 0) {
      rows.push({ time: '', label: 'No time', appts: noTime, isNow: false });
    }
    for (let m = first; m <= last; m += size) {
      const key = fromMinutes(m);
      rows.push({ time: key, label: label12(key), appts: bySlot.get(key) ?? [], isNow: key === nowKey });
    }

    // 4) "Booked slots only" hides the empty rows
    if (this.onlyBooked()) {
      return rows.filter(r => r.appts.length > 0);
    }
    return rows;
  });

  // ---------------------------------------------------------------
  // Start: when [date] changes, load it – only if the parent gives no [data]
  // ---------------------------------------------------------------
  constructor() {
    effect(() => {
      const day = this.date();
      const parentGivesData = Array.isArray(this.data());
      untracked(() => {
        this.now.set(new Date());
        if (!parentGivesData) this.load(day);
        else this.scrollToNowIfToday();
      });
    });
  }

  // ---------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------

  private getDay(day: Date): Promise<any> {
    const tv: tags[] = [
      { T: 'dk1', V: mdy(day) },
      { T: 'c10', V: '1.1' },
    ];
    return firstValueFrom(this.srv.getdata('doctorappointments', tv));
  }

  async load(day: Date) {
    this.now.set(new Date());
    this.selfLoading.set(true);
    this.error.set('');
    this.selfRows.set([]);

    try {
      const result = await this.getDay(day);
      if (!sameDay(day, this.date())) return;          // date changed meanwhile

      const rows = findRows(result, 'timeLabel').map(toAppt);
      this.selfRows.set(rows);
      this.loaded.emit(rows);
      this.scrollToNowIfToday();
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load appointments.');
    } finally {
      this.selfLoading.set(false);
    }
  }

  /** Refresh (self-load mode only; with [data] the parent refreshes its rows). */
  reload() {
    if (!Array.isArray(this.data())) this.load(this.date());
  }

  /** After the rows are drawn, scroll so the current time slot is visible. */
  private scrollToNowIfToday() {
    if (!this.isToday()) return;
    setTimeout(() => {
      const row = this.host.nativeElement.querySelector('.ad-slot.now');
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  // ---------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------

  /** -1 = previous day, +1 = next day */
  shiftDay(step: number) {
    const next = new Date(this.date());
    next.setDate(next.getDate() + step);
    this.date.set(startOfDay(next));
  }

  goToday() {
    this.date.set(startOfDay(new Date()));
  }

  openAppt(appt: Appt) {
    this.apptClick.emit(appt);
  }

  bookSlot(slot: TimeSlot) {
    if (!slot.time) return;
    this.slotClick.emit({ date: this.date(), time: slot.time });
  }

  // ---------------------------------------------------------------
  // Used by the html
  // ---------------------------------------------------------------

  /** "Checked In" -> "st-checked-in" (status colour) */
  statusClass(status: ApptStatus): string {
    return 'st-' + status.toLowerCase().split(' ').join('-');
  }

  /** "Fatima Rahman" -> "FR" */
  initials(name: string): string {
    const words = String(name ?? '').split(' ').filter(w => w !== '');
    let result = '';
    for (const word of words.slice(0, 2)) result += word[0];
    return result.toUpperCase();
  }
}

// =====================================================================
// Time helpers
// =====================================================================

/** '09:40' -> 580 (minutes after midnight) */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** 580 -> '09:40' */
function fromMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

/** Start of the slot a time falls in:  ('09:40', 30) -> '09:30' */
function slotStart(hhmm: string, size: number): string {
  const minutes = toMinutes(hhmm);
  return fromMinutes(minutes - (minutes % size));
}

/** '14:30' -> '2:30 PM' */
function label12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h < 12 ? 'AM' : 'PM';
  return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + ampm;
}

/** Date -> 'HH:mm' */
function hhmmOf(date: Date): string {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}
