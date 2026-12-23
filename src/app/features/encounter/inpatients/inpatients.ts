// =====================================================================
//  Inpatients  (standalone)
//  ---------------------------------------------------------------------
//  Tab 1 "Inpatients": top bar (Currently Admitted, Admitted Today, Discharged Today,
//        Admission Date + date), then one tile per patient
//        (name, age/sex, admitted date, number of days in hospital)
//  Tab 2 "Admission": opens when a tile is clicked
//        left  : <app-patient-info-vertical>
//        right : <app-clinic-consultation> for the admission's encounter
//
//  Data: GHOService.getdata('doctorappointments', dk1 = MM/dd/yyyy (today), c10 = '1.3')
//        rows: Id, encounterId, patientId, name, ageSex, ward, bed, days, admittedOn, diagnosis
//        [days] comes from SQL (DATEDIFF); if missing it is counted from admittedOn.
// =====================================================================

import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { EncounterComponent } from '../encounter/encounter.component';
import { PatientInfoVerical } from '../../patients/patient-info-vertical/patient-info-vertical';
import { DrugChart } from '../drug-chart/drug-chart';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel, GhoTabContent } from '../../../core/controls/ui/tabs';
import { GhoPop } from '../../../core/controls/ui/pop';
import { GhoCalendar } from '../../../core/controls/ui/calendar';
import { AddInpatient } from '../../in-patients/components/add-inpatient/add-inpatient';

// ⚠ Your component – fix the path / class name if it differs in your project:

/** One admitted patient (a row from the database). */
export interface Inpatient {
  Id: number | string;             // admission id
  encounterId: string;             // encounter opened in the clinic consultation
  patientId: string;
  name: string;
  ageSex: string;
  admittedOn: string;              // admitted date text as it comes from the database (shown if it can't be read)
  ward?: string;
  bed?: string;
  diagnosis?: string;
  // added in code:
  admitted: Date | null;           // added in code: admittedOn as a date (null if it can't be read)
  days: number;                    // days in hospital: from SQL [days], else counted (0 = admitted today)
  [column: string]: any;           // other columns are kept
}

/** Sort order of the tiles. */
type SortBy = 'days' | 'name' | 'ward';

/** Which admissions to show (top bar). Sent to the API as c1. */
export type AdmissionView = 'current' | 'admittedToday' | 'dischargedToday' | 'admissionDate';

export interface ViewOption {
  key: AdmissionView;
  label: string;
  icon: string;
  dated: boolean;     // true = has its own date picker (sent as dk1)
}

export const ADMISSION_VIEWS: ViewOption[] = [
  { key: 'current', label: 'Currently Admitted', icon: 'personal_injury', dated: false },
  { key: 'admittedToday', label: 'Admitted Today', icon: 'person_add', dated: false },
  { key: 'dischargedToday', label: 'Discharged Today', icon: 'logout', dated: false },
  { key: 'admissionDate', label: 'Admission Date', icon: 'calendar_month', dated: true },
];

@Component({
  selector: 'app-inpatients',
  imports: [DatePipe, GhoIcon, GhoTabs, GhoTab, GhoTabLabel, GhoTabContent, EncounterComponent, PatientInfoVerical, DrugChart, GhoPop, GhoCalendar, AddInpatient],
  templateUrl: './inpatients.html',
  styleUrl: './inpatients.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inpatients implements OnInit {

  private srv = inject(GHOService);

  // ---------------------------------------------------------------
  // State
  // ---------------------------------------------------------------
  readonly idx = signal(0);                        // open tab: 0 Inpatients, 1 Admission
  readonly patients = signal<Inpatient[]>([]);
  readonly selected = signal<Inpatient | null>(null);
  readonly search = signal('');
  readonly sortBy = signal<SortBy>('days');

  // top bar
  readonly views = ADMISSION_VIEWS;
  readonly view = signal<AdmissionView>('current');      // selected option
  readonly viewDate = signal(startOfToday());             // date for 'Admission Date'

  /** The selected option (label, icon …). */
  readonly viewInfo = computed(() => ADMISSION_VIEWS.find(v => v.key === this.view()) ?? ADMISSION_VIEWS[0]);
  readonly loading = signal(false);
  readonly error = signal('');
  isAddInpatient: boolean = false

  // ---------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------

  /** Tiles after the search box, in the chosen order. */
  readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    let list = this.patients();

    if (text !== '') {
      list = list.filter(p => [p.name, p.patientId, p.ward, p.bed].join(' ').toLowerCase().includes(text));
    }

    const sorted = [...list];
    if (this.sortBy() === 'days') sorted.sort((a, b) => b.days - a.days);                       // longest stay first
    if (this.sortBy() === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (this.sortBy() === 'ward') sorted.sort((a, b) => `${a.ward} ${a.bed}`.localeCompare(`${b.ward} ${b.bed}`, undefined, { numeric: true }));
    return sorted;
  });

  /** Numbers for the summary line. */
  readonly summary = computed(() => {
    const list = this.patients();
    const today = list.filter(p => p.days === 0).length;
    const long = list.filter(p => p.days >= 7).length;
    const avg = list.length ? Math.round((list.reduce((sum, p) => sum + p.days, 0) / list.length) * 10) / 10 : 0;
    return { total: list.length, today, long, avg };
  });

  // ---------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------
  ngOnInit() {
    this.load();
  }

  // ---------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------

  async load() {
    this.loading.set(true);
    this.error.set('');

    // dated options send their picked date, the others send today
    const day = this.viewInfo().dated ? this.viewDate() : new Date();
    const tv: tags[] = [
      { T: 'dk1', V: mdy(day) },
      { T: 'c1', V: this.view() },        // current | admittedToday | dischargedToday | admissionDate
      { T: 'c10', V: '1.1' },
    ];

    try {
      const result = await firstValueFrom(this.srv.getdata('inpatientAdmission', tv));
      const rows = findRows(result, 'admittedOn').map(toInpatient);
      this.patients.set(rows);

      // keep the open admission up to date after a refresh
      const open = this.selected();
      if (open) this.selected.set(rows.find(r => String(r.Id) === String(open.Id)) ?? open);
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load inpatients.');
    } finally {
      this.loading.set(false);
    }
  }

  addInpatient() {
    this.isAddInpatient = true;
  }
  closeInpatientAdmission(): void {
    this.isAddInpatient = false;
    this.load()
  }

  // ---------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------

  /** Top bar option clicked: load that list. */
  setView(view: AdmissionView) {
    if (view === this.view()) return;
    this.view.set(view);
    this.load();
  }

  // ---------- Admission Date picker ----------

  /** Today at 00:00 (latest date that can be picked – nobody is admitted in the future). */
  readonly today = startOfToday();

  /** Is the picked date today? (hides the "Today" button and the › arrow) */
  readonly isPickedToday = computed(() => this.viewDate().getTime() === this.today.getTime());

  /** Picked date relative to today, shown under the date: "Today", "Yesterday", "3 days ago". */
  readonly pickedAgo = computed(() => {
    const days = daysBetween(this.viewDate(), this.today);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return days + ' days ago';
  });

  /** Calendar dropdown open? */
  readonly calendarOpen = signal(false);

  /** Quick picks shown beside the calendar. */
  readonly quickDays = [
    { label: 'Today', back: 0 },
    { label: 'Yesterday', back: 1 },
    { label: '2 days ago', back: 2 },
    { label: '1 week ago', back: 7 },
  ];

  /** Quick pick: today minus 'back' days; closes the calendar. */
  pickDaysAgo(back: number) {
    const day = new Date(this.today);
    day.setDate(day.getDate() - back);
    this.calendarOpen.set(false);
    this.pickDate(day);
  }

  /** Day clicked in the calendar: pick it and close. */
  pickFromCalendar(date: Date | null) {
    this.calendarOpen.set(false);
    this.pickDate(date);
  }

  /** Is this quick pick the picked date? */
  isDaysAgo(back: number): boolean {
    return daysBetween(this.viewDate(), this.today) === back;
  }

  /** Date chosen (calendar, arrows, quick picks). */
  pickDate(date: Date | null) {
    if (!date) return;
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    if (day.getTime() === this.viewDate().getTime()) return;
    this.viewDate.set(day > this.today ? this.today : day);
    this.load();
  }

  /** ‹ / › arrows: one day back or forward (not past today). */
  shiftDate(step: number) {
    const next = new Date(this.viewDate());
    next.setDate(next.getDate() + step);
    this.pickDate(next);
  }

  /** "Today" button. */
  pickToday() {
    this.pickDate(this.today);
  }

  /** Tile clicked: show the admission tab for this patient. */
  open(p: Inpatient) {
    this.selected.set(p);
    this.idx.set(1);
  }

  /** Back to the tiles. */
  backToList() {
    this.idx.set(0);
  }

  /** Consultation saved: refresh the tiles (diagnosis etc. may have changed). */
  onSaved() {
    this.load();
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

  /** '45 F' / 'Female' -> 'female', '64 M' / 'Male' -> 'male', anything else -> null (no icon). */
  gender(ageSex: string): 'male' | 'female' | null {
    const text = String(ageSex ?? '').trim().toLowerCase();
    if (/\b(f|female|woman|girl)$/.test(text) || /\bfemale\b/.test(text)) return 'female';
    if (/\b(m|male|man|boy)$/.test(text) || /\bmale\b/.test(text)) return 'male';
    return null;
  }

  /** 0 -> "Admitted today", 1 -> "1 day", 5 -> "5 days" */
  daysText(days: number): string {
    if (days <= 0) return 'Admitted today';
    return days === 1 ? '1 day' : days + ' days';
  }

  /** Colour of the days badge: new (today), normal, long (7+), very long (14+). */
  stayClass(days: number): string {
    if (days <= 0) return 'stay-new';
    if (days >= 14) return 'stay-vlong';
    if (days >= 7) return 'stay-long';
    return 'stay-normal';
  }
}

// =====================================================================
// Helpers
// =====================================================================

/** Database row -> Inpatient (kept as-is). Uses the query's [days]; only counts them itself if the query has none. */
function toInpatient(row: any): Inpatient {
  const admitted = parseDate(row.admittedOn);
  const dbDays = Number(row.days);

  let days = 0;
  if (row.days !== null && row.days !== undefined && row.days !== '' && Number.isFinite(dbDays)) {
    days = dbDays;                                   // from SQL: DATEDIFF(...)
  } else if (admitted) {
    days = daysBetween(admitted, new Date());        // fallback: count from the admitted date
  }

  return {
    ...row,
    encounterId: String(row.encounterId ?? ''),
    patientId: String(row.patientId ?? ''),
    name: String(row.name ?? ''),
    ageSex: String(row.ageSex ?? ''),
    admitted: admitted,
    days: Math.max(0, days),
  };
}

/** Today at 00:00. */
function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Whole calendar days from one date to another (time of day ignored). */
function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** Admitted date text -> Date. Reads 'MM/dd/yyyy …' first, then any format the browser understands. Wrong text -> null. */
function parseDate(value: unknown): Date | null {
  const text = String(value ?? '').trim();
  if (!text) return null;

  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    const month = Number(match[1]) - 1;
    const date = new Date(Number(match[3]), month, Number(match[2]));
    return date.getMonth() === month ? date : null;
  }

  const any = new Date(text);                        // e.g. 'Dec 11 2026 10:30AM', ISO dates
  return isNaN(any.getTime()) ? null : any;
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
