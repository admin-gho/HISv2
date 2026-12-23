import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';

export interface ScheduleSlot { SlotStart: string; ScheduleID: string; IsValid: number; WorkCategoryID: number; }
export interface DoctorSchedule { EmployeeID: number; DayID: number; DoctorName: string; dt: ScheduleSlot[]; }
export interface SlotClickEvent { employeeId: number; doctorName: string; scheduleId: string; slotStart: string; }

type SlotType = 'all' | 'op' | 'telemedicine';

/** One slot from dwsch: i = schedule id, t = time text, s = 1 free / 0 booked, c = 1 OP / 4 telemedicine. */
interface Slot { i: string; t: string; s: number; c: number; }
/** One doctor from dwsch: e = employee id, dr = name, sp = specialty, img, Rate = fee, t = slots. */
interface Doctor { e: number | string; dr: string; sp?: string; img?: string; Rate?: number | string; t: Slot[]; }

interface DoctorView { d: Doctor; free: number; total: number; slots: Slot[]; }

@Component({
  selector: 'timeslots',
  standalone: true,
  imports: [DatePipe, GhoIcon, GhoDatePop],
  templateUrl: './timeslots.html',
  styleUrl: './timeslots.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Timeslots {
  private srv = inject(GHOService);

  // ---------- inputs / outputs (same as before) ----------
  readonly doctors = input<DoctorSchedule[]>();          // kept for existing bindings (not used)
  readonly scheduleDate = input<Date | string | null | undefined>();
  readonly key = input<string>('0');
  /** Show only this doctor ('0' / 0 = all). "All doctors" clears it here. */
  readonly doctorId = input<number | string>(0);
  readonly doctorFilter = linkedSignal(() => this.doctorId());
  readonly slotSelected = output<SlotClickEvent>();
  /** [{ d: employee id, i: schedule id, t: slot time, n: doctor name }] */
  readonly scheduleselected = output<any[]>();

  // ---------- state ----------
  readonly date = linkedSignal(() => this.notPast(this.toDate(this.scheduleDate()) ?? this.today()));
  readonly minDate = this.today();
  readonly ds = signal<Doctor[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly slotType = signal<SlotType>('all');
  readonly freeOnly = signal(false);
  readonly selectedKey = signal<string | null>(null);   // `${doctor e}|${slot i}`
  readonly calOpen = signal(false);

  /** Date sent to the API (M/D/YYYY, same as before). */
  readonly dateOnly = computed(() => this.date().toLocaleDateString('en-US'));
  readonly isToday = computed(() => this.sameDay(this.date(), this.today()));

  /** Seven-day strip; moves by a week with ‹ ›, and follows the picked date. */
  readonly stripStart = linkedSignal(() => {
    const d = this.date(), t = this.today();
    return d >= t && d < this.addDays(t, 7) ? t : d;
  });
  readonly strip = computed(() => Array.from({ length: 7 }, (_, n) => this.addDays(this.stripStart(), n)));

  readonly typeTabs: { key: SlotType; label: string; icon: string }[] = [
    { key: 'all', label: 'All', icon: 'apps' },
    { key: 'op', label: 'OP', icon: 'medical_services' },
    { key: 'telemedicine', label: 'Telemedicine', icon: 'videocam' },
  ];

  /** Doctor dropdown: every doctor of the day with free slots. */
  readonly doctorOptions = computed(() => this.ds()
    .map(d => ({ id: String(d.e), name: d.dr, sp: d.sp ?? '', free: d.t.filter(s => this.canBook(s)).length }))
    .sort((a, b) => a.name.localeCompare(b.name)));

  /** Doctors after the doctor filter (before slot type). */
  private readonly doctorList = computed(() => {
    const id = String(this.doctorFilter() ?? '0');
    return this.ds().filter(d => id === '0' || id === '' || String(d.e) === id);
  });

  /** Free slots per type, for the counts on the type buttons. */
  readonly typeCounts = computed(() => {
    const n = { all: 0, op: 0, telemedicine: 0 };
    for (const d of this.doctorList()) for (const s of d.t) {
      if (!this.canBook(s)) continue;
      n.all++;
      if (s.c === 1) n.op++;
      if (s.c === 4) n.telemedicine++;
    }
    return n;
  });

  readonly view = computed<DoctorView[]>(() => {
    const type = this.slotType(), freeOnly = this.freeOnly();
    return this.doctorList().map(d => {
      const typed = d.t.filter(s => type === 'all' || (type === 'op' ? s.c === 1 : s.c === 4));
      const shown = freeOnly ? typed.filter(s => this.canBook(s)) : typed;
      return { d, free: typed.filter(s => this.canBook(s)).length, total: typed.length, slots: shown };
    }).filter(v => v.total > 0);
  });

  readonly doctorPicked = computed(() => !!this.doctorFilter() && String(this.doctorFilter()) !== '0');
  /** Any filter on → "Clear filters" next to the dates. */
  readonly anyFilter = computed(() => this.doctorPicked() || this.slotType() !== 'all' || this.freeOnly());

  constructor() {
    // load whenever the date changes
    effect(() => {
      const day = this.dateOnly();
      untracked(() => this.get(day));
    });
  }

  // ---------- API ----------
  async get(day = this.dateOnly()) {
    const tv: tags[] = [{ T: 'dk1', V: day }, { T: 'c10', V: '1' }];
    this.loading.set(true);
    this.error.set('');
    this.selectedKey.set(null);
    try {
      const r = await firstValueFrom(this.srv.getdata('dwsch', tv));
      if (day !== this.dateOnly()) return;                 // another date was picked meanwhile
      if (r?.Status != 1) { this.ds.set([]); this.error.set(r?.Info || 'Could not load the schedule.'); return; }
      let list: any = [];
      try { list = JSON.parse(r.Data?.[0]?.[0]?.['o'] ?? '[]'); } catch { list = []; }
      this.ds.set((Array.isArray(list) ? list : []).map((d: any) => ({ ...d, t: Array.isArray(d?.t) ? d.t : [] })));
    } catch (err: any) {
      if (day !== this.dateOnly()) return;
      this.ds.set([]);
      this.error.set(err?.message ?? 'Could not load the schedule.');
    } finally {
      if (day === this.dateOnly()) this.loading.set(false);
    }
  }

  // ---------- date ----------
  pickDate(d: Date | null) {
    if (!d || this.startOfDay(d) < this.today()) return;   // no past dates
    this.date.set(this.startOfDay(d));
    this.calOpen.set(false);
  }
  goToday() { this.pickDate(this.today()); }
  shiftStrip(days: number) { this.stripStart.set(this.notPast(this.addDays(this.stripStart(), days))); }
  readonly canGoBack = computed(() => this.stripStart() > this.today());
  isPicked(d: Date) { return this.sameDay(d, this.date()); }
  isTodayDay(d: Date) { return this.sameDay(d, this.today()); }

  // ---------- filters ----------
  setSlotType(t: SlotType) { this.slotType.set(t); }
  setDoctor(id: string) { this.doctorFilter.set(id || 0); }
  clearDoctorFilter() { this.doctorFilter.set(0); }
  clearFilters() { this.clearDoctorFilter(); this.slotType.set('all'); this.freeOnly.set(false); }

  // ---------- slots ----------
  /** Free slots can be booked; telemedicine slots stay clickable (as before). */
  canBook(s: Slot) { return s.s === 1 || s.c === 4; }
  isSelected(d: Doctor, s: Slot) { return this.selectedKey() === `${d.e}|${s.i}`; }

  onSlotClick(d: Doctor, s: Slot) {
    if (!this.canBook(s)) return;
    this.selectedKey.set(`${d.e}|${s.i}`);
    this.scheduleselected.emit([{ d: d.e, i: s.i, t: s.t, n: d.dr }]);
    this.slotSelected.emit({ employeeId: Number(d.e), doctorName: d.dr, scheduleId: String(s.i), slotStart: s.t });
  }

  initials(name: string) {
    return (name ?? '').replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'DR';
  }
  imgFailed(d: Doctor) { this.ds.update(l => l.map(x => x === d ? { ...x, img: '' } : x)); }

  // ---------- helpers ----------
  private toDate(v: Date | string | null | undefined): Date | null {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? null : this.startOfDay(d);
  }
  private notPast(d: Date) { return d < this.today() ? this.today() : d; }
  private today() { return this.startOfDay(new Date()); }
  private startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  private addDays(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  private sameDay(a: Date, b: Date) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
}
