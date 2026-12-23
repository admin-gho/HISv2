import {
  ChangeDetectionStrategy, Component, EventEmitter, OnChanges, OnInit, Output,
  SimpleChanges, computed, effect, inject, linkedSignal, output, signal, untracked, viewChild,
  input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { catchError, throwError } from 'rxjs';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { LabCalendar } from '../lab-calender/lab-calendar';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';
import { GhoLoadError } from '../../../core/controls/ui/load-error';


type ChipKey = 'All' | 'Completed' | 'NotBilled' | 'PayPending' | 'Vendor';

interface LabRow {
  raw: any;               // original row, emitted on click so the parent gets what it got before
  id: number;
  patient: string;
  date: Date | null;
  timeLabel: string;
  doctor: string;
  amount: number | null;
  tests: number;
  billed: string;
  payment: string;
  ext: number;
  status: string;
}

/** "Dec 17, 2026 10:01 PM" -> Date (manual parse, so it never depends on browser quirks) */
function parseOrderDate(text: string): Date | null {
  const m = /^([A-Za-z]{3})\w*\s+(\d{1,2}),\s*(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(text ?? '').trim());
  if (!m) { const d = new Date(text); return isNaN(d.getTime()) ? null : d; }
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  let hour = Number(m[4]) % 12;
  if ((m[6] ?? '').toUpperCase() === 'PM') hour += 12;
  return new Date(Number(m[3]), months.indexOf(m[1].toLowerCase()), Number(m[2]), hour, Number(m[5]));
}

function toRow(r: any): LabRow {
  const date = parseOrderDate(r['Order Date']);
  return {
    raw: r,
    id: Number(r['ID']),
    patient: String(r['Patient'] ?? '').trim(),
    date,
    timeLabel: date ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '',
    doctor: String(r['Doctor'] ?? '').replace(/\s+/g, ' ').trim(),
    amount: r['Amount'] === null || r['Amount'] === undefined ? null : Number(r['Amount']),
    tests: Number(r['# Tests'] ?? 0),
    billed: String(r['Billed'] ?? ''),
    payment: String(r['Payment'] ?? ''),
    ext: Number(r['ExtCount'] ?? 0),
    status: String(r['LabStatus'] ?? r['Status'] ?? '').trim(),   // 'Pending' | 'Completed'
  };
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

@Component({
  selector: 'lab-schedule',
  standalone: true,
  imports: [DatePipe, CurrencyPipe, GhoIcon, LabCalendar, GhoDatePop, GhoLoadError],
  templateUrl: './labschedule.html',
  styleUrl: './labschedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabSchedule implements OnInit, OnChanges {
  readonly calOpen = signal(false);
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');
  @Output() rowclicked = new EventEmitter<any>();
  readonly hideActions = input(false);
  /** Starting rows per page (0 = all) */
  readonly pageSize = input<number>(20);

  addlaborder = output<void>();
  addradiologyorder = output<void>();

  private srv = inject(GHOService);
  employeeId: string | null = localStorage.getItem('employeeId');

  private readonly cal = viewChild(LabCalendar);

  // ---------- state ----------
  readonly orders = signal<LabRow[]>([]);
  readonly loading = signal(false);
  readonly selectedDate = signal<Date>(new Date());
  readonly view = signal<'list' | 'timeline'>('list');
  readonly chip = signal<ChipKey>('All');
  readonly doctor = signal<string>('All');
  readonly search = signal('');
  readonly page = signal(1);
  readonly sizeOptions = [15, 20, 30, 50, 0];
  readonly rows = linkedSignal(() => this.pageSize());
  readonly chips: { key: ChipKey; label: string }[] = [
    { key: 'All', label: 'All' },
    { key: 'Completed', label: 'Completed' },
    { key: 'NotBilled', label: 'Bill Not Created' },
    { key: 'PayPending', label: 'Payment Pending' },
    { key: 'Vendor', label: 'Vendor Orders' },
  ];

  private readonly predicates: Record<ChipKey, (o: LabRow) => boolean> = {
    All: () => true,
    Completed: o => o.status === 'Completed',
    NotBilled: o => o.billed === 'Not Billed',
    PayPending: o => o.payment === 'Pending',
    Vendor: o => o.ext > 0,
  };

  // ---------- derived ----------
  readonly isToday = computed(() => sameDay(this.selectedDate(), new Date()));
  readonly totalCount = computed(() => this.orders().length);

  readonly chipCounts = computed(() => {
    const out = {} as Record<ChipKey, number>;
    for (const c of this.chips) out[c.key] = this.orders().filter(this.predicates[c.key]).length;
    return out;
  });

  readonly summaryItems = computed(() => {
    const n = this.chipCounts();
    return [
      { key: 'All' as ChipKey, label: 'Total Orders', icon: 'calculate', tone: 'all', count: n.All },
      { key: 'Completed' as ChipKey, label: 'Completed', icon: 'check_circle', tone: 'done', count: n.Completed },
      { key: 'NotBilled' as ChipKey, label: 'Bill Not Created', icon: 'add_shopping_cart', tone: 'warn', count: n.NotBilled },
      { key: 'PayPending' as ChipKey, label: 'Payment Pending', icon: 'payments', tone: 'info', count: n.PayPending },
      { key: 'Vendor' as ChipKey, label: 'Vendor Orders', icon: 'dataset_linked', tone: 'muted', count: n.Vendor },
    ];
  });

  readonly doctorCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const o of this.orders()) if (o.doctor) counts.set(o.doctor, (counts.get(o.doctor) ?? 0) + 1);
    const max = Math.max(1, ...counts.values());
    return Array.from(counts, ([doctor, count]) => ({ doctor, count, pct: (count / max) * 100 }))
      .sort((a, b) => b.count - a.count);
  });

  /** After chip + doctor + search, newest first */
  readonly visibleOrders = computed(() => {
    const test = this.predicates[this.chip()];
    const doc = this.doctor();
    const text = this.search().trim().toLowerCase();
    let list = this.orders().filter(test);
    if (doc !== 'All') list = list.filter(o => o.doctor === doc);
    if (text) list = list.filter(o => (o.patient + ' ' + o.doctor + ' ' + o.id).toLowerCase().includes(text));
    return [...list].sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
  });

  readonly timeline = computed(() => {
    const groups = new Map<number, LabRow[]>();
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
  readonly pagedOrders = computed(() => {
    const page = Math.min(this.page(), this.pageCount());
    const start = (page - 1) * this.perPage();
    return this.visibleOrders().slice(start, start + this.perPage());
  });
  readonly pageText = computed(() => {
    const total = this.visibleOrders().length;
    if (total === 0) return '0 of 0';
    const page = Math.min(this.page(), this.pageCount());
    return (page - 1) * this.perPage() + 1 + '–' + Math.min(page * this.perPage(), total) + ' of ' + total;
  });
  /** Current page, clamped so it never points past the last page */
  readonly currentPage = computed(() => Math.min(Math.max(1, this.page()), this.pageCount()));
  readonly isFirstPage = computed(() => this.currentPage() <= 1);
  readonly isLastPage = computed(() => this.currentPage() >= this.pageCount());
  /** Show the pager once there are more orders than the smallest page size */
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
    // back to page 1 whenever the filters change
    effect(() => {
      this.selectedDate(); this.chip(); this.doctor(); this.search();
      untracked(() => this.page.set(1));
    });
  }

  ngOnInit(): void { this.loadLabOrders(); }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['drid'] && !changes['drid'].firstChange) this.loadLabOrders();
  }

  // ---------- data ----------
  formatDate(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${mm}/${dd}/${date.getFullYear()}`;
  }

  /** Called by the template's refresh button and by the date controls. */
  loadLabOrders(): void { this.get(); }

  /** Refresh button: reload the day and the calendar counts. */
  refresh(): void { this.loadLabOrders(); }

  get(): void { this.fetch([{ T: 'c1', V: '3' }]); }

  getLabOrderByDoctor(): void {
    this.fetch([{ T: 'dk2', V: this.employeeId }, { T: 'c1', V: '6' }]);
  }

  private fetch(extra: tags[]): void {
    const day = this.selectedDate();
    this.search.set('');
    this.chip.set('All');
    this.doctor.set('All');
    this.loading.set(true);

    const tv: tags[] = [{ T: 'dk1', V: this.formatDate(day) }, ...extra, { T: 'c10', V: '8' }];

    this.loadError.set('');
    this.srv.getdata('dworder', tv).pipe(
      catchError(err => {
        if (sameDay(day, this.selectedDate())) {
          this.loading.set(false);
          this.orders.set([]);
          this.loadError.set('Check the connection and try again.');
        }
        this.srv.openDialog('Lab Orders', 'e', err?.message ?? 'Failed to load lab orders.');
        return throwError(() => err);
      }),
    ).subscribe((r: ghoresult) => {
      if (!sameDay(day, this.selectedDate())) return;       // date changed meanwhile
      this.loading.set(false);
      if (r.Status == 1) this.orders.set((r.Data?.[0] ?? []).map(toRow));
      else {
        this.orders.set([]);
        this.loadError.set(r.Info || 'The server did not return the orders.');
        this.srv.openDialog('Lab Orders', 'w', r.Info);
      }
    });
  }

  // ---------- actions ----------
  private go(d: Date) { this.selectedDate.set(new Date(d)); this.loadLabOrders(); }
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

  // ---------- template helpers ----------
  initials(name: string): string {
    const w = String(name ?? '').trim().split(/\s+/).filter(Boolean);
    return w.length ? w.slice(0, 2).map(x => x[0]).join('').toUpperCase() : '?';
  }
  statusClass(o: LabRow) { return o.status === 'Completed' ? 'ok' : o.status === 'Pending' ? 'warn' : 'muted'; }
  billClass(o: LabRow) { return o.billed === 'Billed' ? 'ok' : 'warn'; }
  payClass(o: LabRow) { return o.payment === 'Paid' ? 'ok' : o.payment === 'Pending' ? 'info' : 'muted'; }
}