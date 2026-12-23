// =====================================================================
//  Appointment list  (standalone)
//  ---------------------------------------------------------------------
//  Shows the appointments of one day with status chips, search and a
//  "New appointment" button. Loads its own data when [date] changes.
//  Two tabs: List (grid with pages) and Calendar (<app-appt-day> with the same rows).
//
//  Use:
//    <app-appt-list [(date)]="day" (apptClick)="open($event)" (create)="newAppt($event)" />
//
//  Data: GHOService.getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.1')
//        result set with columns Id, status, timeLabel, name, ageSex, visitType, patientId, reason
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, model, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { ApptDay, SlotClick } from '../appt-day/appt-day';
import { GHOService } from '../../../services/ghosrvs';
import {
  Appt, ApptStatus, STATUS_FILTERS,
  findNextUp, findRows, hhmm, mdy, sameDay, sortByTime, startOfDay, toAppt,
} from './appt-list.model';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'app-appt-list',
  imports: [DatePipe, GhoIcon, ApptDay],
  templateUrl: './appt-list.html',
  styleUrl: './appt-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApptList {

  private srv = inject(GHOService);

  // ---------------------------------------------------------------
  // Inputs / outputs
  // ---------------------------------------------------------------

  /** Day to show. Two-way: "back to today" changes it.   [(date)]="day" */
  readonly date = model<Date>(startOfDay(new Date()));

  /** Status chip. Two-way so the parent can set it (e.g. a tile click).   [(filter)]="status" */
  readonly filter = model<'All' | ApptStatus>('All');

  /** Which tab is open: 'list' or 'calendar'. Two-way:  [(view)]="view" */
  readonly view = model<'list' | 'calendar'>('list');

  /** Starting rows per page.   [pageSize]="20"   (0 = all) */
  readonly pageSize = input(15);

  /** An appointment row was clicked. */
  readonly apptClick = output<Appt>();

  /** "New appointment" was clicked – gives the day shown in the list. */
  readonly create = output<Date>();

  /** Calendar tab: the + in a time slot was clicked – gives the day and 'HH:mm'. */
  readonly slotClick = output<SlotClick>();

  /** Fires after each load with the rows (the parent can use them for counts). */
  readonly loaded = output<Appt[]>();

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  readonly filters = STATUS_FILTERS;
  readonly appts = signal<Appt[]>([]);
  readonly search = signal('');
  readonly page = signal(1);                            // current page, starts at 1

  /** Choices in the "Rows" dropdown. 0 = All. */
  readonly sizeOptions = [15, 20, 30, 50, 0];

  /** Rows per page chosen in the dropdown. Starts from [pageSize]. 0 = show all. */
  readonly rows = linkedSignal(() => this.pageSize());
  readonly loading = signal(false);
  readonly error = signal('');

  // ---------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------

  readonly isToday = computed(() => sameDay(this.date(), new Date()));

  /** Count per status for the chips: { All: 12, Completed: 3, ... } */
  readonly statusCounts = computed(() => {
    const counts: Record<string, number> = { All: this.appts().length };
    for (const appt of this.appts()) {
      counts[appt.status] = (counts[appt.status] ?? 0) + 1;
    }
    return counts;
  });

  /** Seen today = Completed. */
  readonly done = computed(() => this.appts().filter(a => a.status === 'Completed').length);

  /** Waiting = Checked In. */
  readonly waiting = computed(() => this.appts().filter(a => a.status === 'Checked In').length);

  /** Booked = all except Cancelled. */
  readonly booked = computed(() => this.appts().filter(a => a.status !== 'Cancelled').length);

  /** Row to highlight (only today). */
  readonly nextUp = computed(() => this.isToday() ? findNextUp(this.appts(), hhmm(new Date())) : null);

  /** List after the status chip and the search box, sorted by time. */
  readonly visibleAppts = computed(() => {
    const status = this.filter();
    const text = this.search().trim().toLowerCase();
    let list = this.appts();

    if (status !== 'All') {
      list = list.filter(a => a.status === status);
    }
    if (text !== '') {
      list = list.filter(a => (a.name + ' ' + a.reason + ' ' + a.patientId).toLowerCase().includes(text));   // MRN is searchable but not shown
    }
    return sortByTime(list);
  });

  // ---------------------------------------------------------------
  // Pagination
  // ---------------------------------------------------------------

  /** Rows per page as a number (All = every row). */
  readonly perPage = computed(() => this.rows() > 0 ? this.rows() : Math.max(1, this.visibleAppts().length));

  /** Number of pages (at least 1). */
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visibleAppts().length / this.perPage())));

  /** Rows of the current page. */
  readonly pagedAppts = computed(() => {
    const page = Math.min(this.page(), this.pageCount());   // stays valid if the list got shorter
    const start = (page - 1) * this.perPage();
    return this.visibleAppts().slice(start, start + this.perPage());
  });

  /** "16–30 of 42" */
  readonly pageText = computed(() => {
    const total = this.visibleAppts().length;
    if (total === 0) return '0 of 0';
    const page = Math.min(this.page(), this.pageCount());
    const from = (page - 1) * this.perPage() + 1;
    const to = Math.min(page * this.perPage(), total);
    return from + '–' + to + ' of ' + total;
  });

  /** Show the bottom bar only when the list is longer than the smallest page size. */
  readonly showPager = computed(() => this.visibleAppts().length > this.sizeOptions[0]);

  /** Page buttons, e.g. [1, 2, 3] or [1, '…', 5, 6, 7, '…', 12] when there are many pages. */
  readonly pageButtons = computed<(number | '…')[]>(() => {
    const count = this.pageCount();
    const current = Math.min(this.page(), count);
    const buttons: (number | '…')[] = [];

    for (let p = 1; p <= count; p++) {
      const nearCurrent = Math.abs(p - current) <= 1;
      if (p === 1 || p === count || nearCurrent) {
        buttons.push(p);
      } else if (buttons[buttons.length - 1] !== '…') {
        buttons.push('…');
      }
    }
    return buttons;
  });

  // ---------------------------------------------------------------
  // Start: load every time [date] changes
  // ---------------------------------------------------------------
  constructor() {
    effect(() => {
      const day = this.date();
      untracked(() => this.load(day));   // untracked: only "date" should re-run this
    });

    // Back to page 1 when the day, status chip or search text changes.
    effect(() => {
      this.date();
      this.filter();
      this.search();
      untracked(() => this.page.set(1));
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

  /** Loads the list for a day. Public: call reload() to refresh. */
  async load(day: Date) {
    this.loading.set(true);
    this.error.set('');
    this.appts.set([]);

    try {
      const result = await this.getDay(day);
      if (!sameDay(day, this.date())) return;          // date changed meanwhile

      const rows = findRows(result, 'timeLabel').map(toAppt);
      this.appts.set(rows);
      this.loaded.emit(rows);
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load appointments.');
    } finally {
      this.loading.set(false);
    }
  }

  reload() {
    this.load(this.date());
  }

  // ---------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------

  goToday() {
    this.date.set(startOfDay(new Date()));
    this.filter.set('All');
  }

  /** "Rows" dropdown changed. 0 = All. Goes back to page 1. */
  setRows(value: string) {
    this.rows.set(Number(value));
    this.page.set(1);
  }

  /** Go to a page (1 .. pageCount). */
  goToPage(page: number) {
    const safe = Math.min(Math.max(1, page), this.pageCount());
    this.page.set(safe);
  }

  setFilter(status: 'All' | ApptStatus) {
    this.filter.set(status);
  }

  setView(view: 'list' | 'calendar') {
    this.view.set(view);
  }

  openAppt(appt: Appt) {
    this.apptClick.emit(appt);
  }

  newAppt() {
    this.create.emit(this.date());
  }

  // ---------------------------------------------------------------
  // Used by the html
  // ---------------------------------------------------------------

  /** "Fatima Rahman" -> "FR" */
  initials(name: string): string {
    const words = String(name ?? '').split(' ').filter(w => w !== '');
    let result = '';
    for (const word of words.slice(0, 2)) result += word[0];
    return result.toUpperCase();
  }

  /** "54 F · Follow-up" under the name. */
  details(a: Appt): string {
    return [a.ageSex, a.visitType].map(x => String(x ?? '').trim()).filter(x => x !== '').join(' · ');
  }

  /** Gender from ageSex ("36 F", "42 Male", "F/36") -> 'm' | 'f' | '' (avatar colour). */
  gender(ageSex: string): 'm' | 'f' | '' {
    const words = String(ageSex ?? '').toLowerCase().split(/[^a-z]+/).filter(w => w !== '');
    if (words.some(w => w === 'f' || w === 'female' || w === 'woman')) return 'f';
    if (words.some(w => w === 'm' || w === 'male' || w === 'man')) return 'm';
    return '';
  }

  /** "9:30 AM" -> { t: '9:30', ap: 'AM' } so the time reads big and AM/PM small. */
  timeParts(label: string): { t: string; ap: string } {
    const text = String(label ?? '').trim();
    const i = text.search(/\s*[ap]\.?m\.?$/i);
    return i > 0 ? { t: text.slice(0, i).trim(), ap: text.slice(i).trim().toUpperCase() } : { t: text, ap: '' };
  }

  /** "Checked In" -> "st-checked-in" (status colour) */
  statusClass(status: ApptStatus): string {
    return 'st-' + status.toLowerCase().split(' ').join('-');
  }
}
