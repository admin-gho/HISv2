import {
  ChangeDetectionStrategy, Component, EventEmitter, OnInit, Output,
  computed, effect, inject, output, signal, untracked, viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { catchError, throwError } from 'rxjs';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { ExternalPharmacyOrders } from '../external-pharmacy-orders/external-pharmacy-order';
// Reuses the calendar built for lab – adjust this path to where LabCalendar lives in your project
import { LabCalendar } from '../../laboratory/lab-calender/lab-calendar';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

type ChipKey = 'All' | 'Pending' | 'Completed' | 'OP' | 'IP' | 'External';

interface RxRow {
  raw: any;
  id: number;
  patient: string;
  date: Date | null;
  timeLabel: string;
  doctor: string;
  type: string;        // 'OP' | 'IP' | 'External'
  medicines: number;
  status: string;      // 'Pending' | 'Completed'
}

/** "Dec 15, 2026 1:20 PM" -> Date */
function parseOrderDate(text: string): Date | null {
  const m = /^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(text ?? '').trim());
  if (!m) { const d = new Date(text); return isNaN(d.getTime()) ? null : d; }
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  let hour = Number(m[4]) % 12;
  if ((m[6] ?? '').toUpperCase() === 'PM') hour += 12;
  return new Date(Number(m[3]), months.indexOf(m[1].toLowerCase()), Number(m[2]), hour, Number(m[5]));
}

function toRow(r: any): RxRow {
  const date = parseOrderDate(r['Order Date']);
  return {
    raw: r,
    id: Number(r['ID']),
    patient: String(r['Patient'] ?? '').trim(),
    date,
    timeLabel: date ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '',
    doctor: String(r['Doctor'] ?? '').replace(/\s+/g, ' ').trim(),
    type: String(r['OrderType'] ?? r['Order Type'] ?? '').trim(),
    medicines: Number(r['MedicineCount'] ?? 0),
    status: String(r['Status'] ?? '').trim(),
  };
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

@Component({
  selector: 'rx-schedule',
  standalone: true,
  imports: [DatePipe, GhoIcon, LabCalendar, ExternalPharmacyOrders, GhoDatePop, GhoLoadError],
  templateUrl: './rxschedule.html',
  styleUrl: './rxschedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RXSchedule implements OnInit {
  readonly calOpen = signal(false);
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');
  @Output() rowclicked = new EventEmitter<any>();
  addlaborder = output<void>();

  private srv = inject(GHOService);
  readonly pharmacyOrder = viewChild(ExternalPharmacyOrders);

  // ---------- state ----------
  readonly orders = signal<RxRow[]>([]);
  readonly loading = signal(false);
  readonly selectedDate = signal<Date>(new Date());
  readonly view = signal<'list' | 'timeline'>('list');
  readonly chip = signal<ChipKey>('All');
  readonly doctor = signal<string>('All');
  readonly search = signal('');
  readonly page = signal(1);
  readonly rows = signal(20);
  readonly sizeOptions = [15, 20, 30, 50, 0];
  readonly isAddOrder = signal(false);

  readonly chips: { key: ChipKey; label: string }[] = [
    { key: 'All', label: 'All' },
    { key: 'Pending', label: 'Pending' },
    { key: 'Completed', label: 'Completed' },
    { key: 'OP', label: 'OP' },
    { key: 'IP', label: 'IP' },
    { key: 'External', label: 'External' },
  ];

  private readonly predicates: Record<ChipKey, (o: RxRow) => boolean> = {
    All: () => true,
    Pending: o => o.status.toLowerCase() === 'pending',
    Completed: o => o.status.toLowerCase() === 'completed',
    OP: o => o.type === 'OP',
    IP: o => o.type === 'IP',
    External: o => o.type === 'External',
  };

  // ---------- derived ----------
  readonly isToday = computed(() => sameDay(this.selectedDate(), new Date()));
  readonly totalCount = computed(() => this.orders().length);

  readonly chipCounts = computed(() => {
    const out = {} as Record<ChipKey, number>;
    for (const c of this.chips) out[c.key] = this.orders().filter(this.predicates[c.key]).length;
    return out;
  });

  readonly totalMedicines = computed(() => this.orders().reduce((s, o) => s + o.medicines, 0));

  readonly summaryItems = computed(() => {
    const n = this.chipCounts();
    return [
      { key: 'All' as ChipKey, label: 'Total Orders', icon: 'receipt_long', tone: 'all', count: n.All },
      { key: 'Pending' as ChipKey, label: 'Pending', icon: 'pending_actions', tone: 'warn', count: n.Pending },
      { key: 'Completed' as ChipKey, label: 'Completed', icon: 'check_circle', tone: 'done', count: n.Completed },
      { key: 'External' as ChipKey, label: 'External / Walk-in', icon: 'storefront', tone: 'info', count: n.External },
    ];
  });

  readonly doctorCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const o of this.orders()) if (o.doctor) counts.set(o.doctor, (counts.get(o.doctor) ?? 0) + 1);
    const max = Math.max(1, ...counts.values());
    return Array.from(counts, ([doctor, count]) => ({ doctor, count, pct: (count / max) * 100 }))
      .sort((a, b) => b.count - a.count);
  });

  readonly visibleOrders = computed(() => {
    const test = this.predicates[this.chip()];
    const doc = this.doctor();
    const text = this.search().trim().toLowerCase();
    let list = this.orders().filter(test);
    if (doc !== 'All') list = list.filter(o => o.doctor === doc);
    if (text) list = list.filter(o =>
      (o.patient + ' ' + o.doctor + ' ' + o.id + ' ' + o.type + ' ' + o.status).toLowerCase().includes(text));
    return [...list].sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  });

  readonly timeline = computed(() => {
    const groups = new Map<number, RxRow[]>();
    for (const o of this.visibleOrders()) {
      const h = o.date ? o.date.getHours() : -1;
      groups.set(h, [...(groups.get(h) ?? []), o]);
    }
    return Array.from(groups, ([hour, items]) => ({
      hour, items,
      label: hour < 0 ? '—' : new Date(2000, 0, 1, hour).toLocaleTimeString('en-US', { hour: 'numeric' }),
    }));
  });

  // ---------- pagination ----------
  readonly perPage = computed(() => this.rows() > 0 ? this.rows() : Math.max(1, this.visibleOrders().length));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visibleOrders().length / this.perPage())));
  readonly currentPage = computed(() => Math.min(Math.max(1, this.page()), this.pageCount()));
  readonly pagedOrders = computed(() => {
    const start = (this.currentPage() - 1) * this.perPage();
    return this.visibleOrders().slice(start, start + this.perPage());
  });
  readonly pageText = computed(() => {
    const total = this.visibleOrders().length;
    if (total === 0) return '0 of 0';
    const p = this.currentPage();
    return (p - 1) * this.perPage() + 1 + '–' + Math.min(p * this.perPage(), total) + ' of ' + total;
  });
  readonly isFirstPage = computed(() => this.currentPage() <= 1);
  readonly isLastPage = computed(() => this.currentPage() >= this.pageCount());
  readonly showPager = computed(() => this.visibleOrders().length > Math.min(...this.sizeOptions.filter(n => n > 0)));
  readonly pageButtons = computed<(number | '…')[]>(() => {
    const count = this.pageCount();
    const current = this.currentPage();
    const out: (number | '…')[] = [];
    for (let p = 1; p <= count; p++) {
      if (p === 1 || p === count || Math.abs(p - current) <= 1) out.push(p);
      else if (out[out.length - 1] !== '…') out.push('…');
    }
    return out;
  });

  constructor() {
    effect(() => {
      this.selectedDate(); this.chip(); this.doctor(); this.search();
      untracked(() => this.page.set(1));
    });
  }

  ngOnInit(): void { this.get(); }

  // ---------- data ----------
  formatDate(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${mm}/${dd}/${date.getFullYear()}`;
  }

  get(): void {
    const day = this.selectedDate();
    this.search.set('');
    this.chip.set('All');
    this.doctor.set('All');
    this.loading.set(true);

    const tv: tags[] = [
      { T: 'dk1', V: this.formatDate(day) },
      { T: 'c1', V: '4' },
      { T: 'c10', V: '8' },
    ];

    this.loadError.set('');
    this.srv.getdata('dworder', tv).pipe(
      catchError(err => {
        if (sameDay(day, this.selectedDate())) {
          this.loading.set(false);
          this.orders.set([]);
          this.loadError.set('Check the connection and try again.');
        }
        this.srv.openDialog('Pharmacy Orders', 'e', err?.message ?? 'Failed to load pharmacy orders.');
        return throwError(() => err);
      }),
    ).subscribe((r: ghoresult) => {
      if (!sameDay(day, this.selectedDate())) return;   // date changed while loading
      this.loading.set(false);
      if (r.Status == 1) this.orders.set((r.Data?.[0] ?? []).map(toRow));
      else {
        this.orders.set([]);
        this.loadError.set(r.Info || 'The server did not return the orders.');
        this.srv.openDialog('Pharmacy Orders', 'w', r.Info);
      }
    });
  }

  refresh(): void { this.get(); }

  // ---------- actions ----------
  private go(d: Date) { this.selectedDate.set(new Date(d)); this.get(); }
  previousDay() { const d = new Date(this.selectedDate()); d.setDate(d.getDate() - 1); this.go(d); }
  nextDay() { const d = new Date(this.selectedDate()); d.setDate(d.getDate() + 1); this.go(d); }
  today() { this.go(new Date()); }
  dateChanged(v: Date | null) { if (v) this.go(v); }
  calendarChanged(v: Date | null) { if (v) this.go(v); }

  setChip(k: ChipKey) { this.chip.set(k); }
  setDoctor(d: string) { this.doctor.set(this.doctor() === d ? 'All' : d); }
  setView(v: 'list' | 'timeline') { this.view.set(v); }
  setRows(v: string | number) { this.rows.set(Number(v)); this.page.set(1); }
  goToPage(p: number | '…') { if (typeof p === 'number') this.page.set(Math.min(Math.max(1, p), this.pageCount())); }
  prevPage() { this.goToPage(this.currentPage() - 1); }
  nextPage() { this.goToPage(this.currentPage() + 1); }

  openRow(o: RxRow) { this.rowclicked.emit(o.id); }

  onPharmacyOrderClosed(): void {
    this.pharmacyOrder()?.resetExternalPharmacyOrder();
    this.isAddOrder.set(false);
    this.get();
  }

  // ---------- template helpers ----------
  initials(name: string): string {
    const w = String(name ?? '').trim().split(/\s+/).filter(Boolean);
    return w.length ? w.slice(0, 2).map(x => x[0]).join('').toUpperCase() : '?';
  }
  statusClass(o: RxRow) {
    const s = o.status.toLowerCase();
    return s === 'completed' ? 'ok' : s === 'pending' ? 'warn' : 'muted';
  }
  typeLabel(t: string) { return t === 'External' ? 'EXT' : t; }
}