// =====================================================================
//  Lab list  (standalone)
//  ---------------------------------------------------------------------
//  Two tabs: "To review" (results back) and "Pending". Critical first.
//  Click a row -> (labClick)
//
//  Use – component loads the labs itself:
//    <app-lab-list [date]="day" (labClick)="openLab($event)" (loaded)="labs = $event" />
//
//  Use – parent gives the rows:
//    <app-lab-list [data]="rows" (labClick)="openLab($event)" />
//
//  Self-load: GHOService.getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.2')
//  Rows: Id, testName, name, patientId, orderedAt, ready (1/0), critical (1/0)
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** One lab order row, as it comes from the database. */
export interface LabItem {
  Id: number | string;
  testName: string;
  name: string;           // patient name
  patientId: string;
  orderedAt: string;      // shown as-is
  ready: boolean;         // true = result is back and needs review
  critical: boolean;
  [column: string]: any;  // any other column from the database is kept
}

@Component({
  selector: 'app-lab-list',
  imports: [GhoIcon],
  templateUrl: './lab-list.html',
  styleUrl: './lab-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabList {

  private srv = inject(GHOService);

  // ---------------------------------------------------------------
  // Inputs / outputs
  // ---------------------------------------------------------------

  /** Day sent to the API (dk1). Changing it reloads (self-load mode). Anything that is not a Date = today. */
  readonly date = input<Date | null | undefined>(startOfDay(new Date()));

  /** [date] checked: always a real Date. */
  readonly day = computed(() => validDate(this.date()));

  /** Rows from the parent (an array). Leave it out, or null/undefined, and the component loads them itself. */
  readonly data = input<any[] | null>(null);

  /** Open tab. Two-way:  [(tab)]="labTab" */
  readonly tab = model<'ready' | 'pending'>('ready');

  /** Title above the list. */
  readonly title = input('Labs');

  /** A lab row was clicked. */
  readonly labClick = output<LabItem>();

  /** Rows after each self-load (e.g. for counts on a tile). */
  readonly loaded = output<LabItem[]>();

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  private readonly selfRows = signal<LabItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  /** Rows shown: from [data] when given, otherwise the self-loaded rows. */
  readonly labs = computed<LabItem[]>(() => {
    const given = this.data();
    if (Array.isArray(given)) return given.map(toLab);
    return this.selfRows();
  });

  /** Numbers on the two tabs. */
  readonly counts = computed(() => {
    const ready = this.labs().filter(l => l.ready).length;
    return { ready: ready, pending: this.labs().length - ready };
  });

  /** Rows of the open tab: critical first, then as they came. */
  readonly visibleLabs = computed(() => {
    const showReady = this.tab() === 'ready';
    const list = this.labs().filter(l => l.ready === showReady);
    return [...list].sort((a, b) => Number(b.critical) - Number(a.critical));
  });

  // ---------------------------------------------------------------
  // Start: load when [date] changes – only if the parent gives no [data]
  // ---------------------------------------------------------------
  private lastDay = '';   // 'MM/dd/yyyy' of the last self-load

  constructor() {
    effect(() => {
      const day = this.day();
      const parentGivesData = Array.isArray(this.data());
      untracked(() => {
        // a new Date object for the same day does not reload; reload() always does
        if (!parentGivesData && mdy(day) !== this.lastDay) this.load(day);
      });
    });
  }

  // ---------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------

  private getDay(day: Date): Promise<any> {
    const tv: tags[] = [
      { T: 'dk1', V: mdy(day) },
      { T: 'c10', V: '1.2' },
    ];
    return firstValueFrom(this.srv.getdata('doctorappointments', tv));
  }

  async load(day: Date) {
    this.lastDay = mdy(day);
    this.loading.set(true);
    this.error.set('');

    try {
      const result = await this.getDay(day);
      if (!sameDay(day, this.day())) return;           // date changed meanwhile

      const rows = findRows(result, 'testName').map(toLab);
      this.selfRows.set(rows);
      this.loaded.emit(rows);
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load labs.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Refresh (self-load mode). */
  reload() {
    if (!Array.isArray(this.data())) this.load(this.day());
  }

  // ---------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------

  setTab(tab: 'ready' | 'pending') {
    this.tab.set(tab);
  }

  openLab(lab: LabItem) {
    this.labClick.emit(lab);
  }
}

// =====================================================================
// Helpers
// =====================================================================

/** Database row -> LabItem (kept as-is, ready/critical turned into true/false). */
export function toLab(row: any): LabItem {
  return {
    ...row,
    ready: isTrue(row.ready),
    critical: isTrue(row.critical),
  };
}

/** 1, '1', true, 'true', 'Y', 'Yes' -> true. Everything else -> false. */
function isTrue(value: unknown): boolean {
  return value === true || value === 1 || /^(1|true|y|yes)$/i.test(String(value ?? ''));
}

/** A real Date at 00:00. Anything else (null, text, a function passed by mistake) -> today. */
function validDate(value: unknown): Date {
  if (value instanceof Date && !isNaN(value.getTime())) return startOfDay(value);
  if (typeof value === 'string' && value !== '' && !isNaN(new Date(value).getTime())) return startOfDay(new Date(value));
  return startOfDay(new Date());
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Date -> 'MM/dd/yyyy' for the API. */
function mdy(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + date.getFullYear();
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
