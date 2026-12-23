import { ChangeDetectionStrategy, Component, computed, EventEmitter, inject, OnInit, Output, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

type Row = Record<string, any>;

/** Known services: icon + colour. Other services found in the data get the default. */
const SERVICES: Record<string, { icon: string; tone: string }> = {
  'General Physician': { icon: 'medical_services', tone: 'blue' },
  'Pharmacy Delivery': { icon: 'local_pharmacy', tone: 'green' },
  'Nursing Services': { icon: 'healing', tone: 'violet' },
  'Lab Collection': { icon: 'science', tone: 'amber' },
};
const SERVICE_DEFAULT = { icon: 'home_health', tone: 'teal' };

/** Columns not shown in the table. */
const HIDDEN = /^(id|bookingid|patientid|providerid|_.*)$/i;

@Component({
  selector: 'homecare-schedule',
  standalone: true,
  imports: [DatePipe, GhoIcon, GhoDatePop, GhoLoadError],
  templateUrl: './homecareschedule.html',
  styleUrl: './homecareschedule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeCareSchedule implements OnInit {
  /** Emits the request id (ID / BookingID column) — same as before. */
  @Output() rowclicked = new EventEmitter<any>();
  addlaborder = output<void>();
  private srv = inject(GHOService);

  // ---------- data (hcare_ dk1 = date, c8 22, c10 2) ----------
  readonly selectedDate = signal(this.startOfDay(new Date()));
  readonly appointments = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly calOpen = signal(false);
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');
  readonly totalCount = computed(() => this.appointments().length);

  // ---------- filters ----------
  readonly service = signal<string | null>(null);
  readonly status = signal<string | null>(null);
  readonly query = signal('');
  readonly page = signal(0);
  readonly pageSize = signal(20);
  readonly sortKey = signal<string | null>(null);
  readonly sortDir = signal<1 | -1>(1);
  readonly selectedId = signal<string | null>(null);

  // ---------- columns ----------
  private col(re: RegExp) { return Object.keys(this.appointments()[0] ?? {}).find(k => re.test(k)) ?? null; }
  readonly idKey = computed(() => this.col(/^(id|bookingid|booking id|requestid)$/i));
  readonly serviceKey = computed(() => this.col(/^service$/i) ?? this.col(/service|type/i));
  readonly statusKey = computed(() => this.col(/status/i));
  readonly patientKey = computed(() => this.col(/patient|^name$/i));
  readonly phoneKey = computed(() => this.col(/phone|mobile|contact/i));
  readonly cols = computed(() => Object.keys(this.appointments()[0] ?? {}).filter(k => !HIDDEN.test(k)));

  /** Service tiles: All + the 4 known services + any other service in the data. */
  readonly serviceTiles = computed(() => {
    const k = this.serviceKey(), counts = new Map<string, number>(Object.keys(SERVICES).map(s => [s, 0]));
    if (k) for (const r of this.appointments()) { const s = String(r[k] ?? '').trim(); if (s) counts.set(s, (counts.get(s) ?? 0) + 1); }
    return [...counts].map(([name, count]) => ({ name, count, ...(SERVICES[name] ?? SERVICE_DEFAULT) }));
  });

  /** Status chips (counts within the selected service). */
  readonly statusChips = computed(() => {
    const k = this.statusKey();
    if (!k) return [];
    const counts = new Map<string, number>();
    for (const r of this.byService()) { const s = String(r[k] ?? '').trim() || '—'; counts.set(s, (counts.get(s) ?? 0) + 1); }
    return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
  });

  private readonly byService = computed(() => {
    const k = this.serviceKey(), s = this.service();
    return !k || !s ? this.appointments() : this.appointments().filter(r => String(r[k] ?? '').trim() === s);
  });

  readonly anyFilter = computed(() => !!(this.service() || this.status() || this.query()));

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase(), sk = this.statusKey(), st = this.status();
    let rows = this.byService()
      .filter(r => !sk || !st || (String(r[sk] ?? '').trim() || '—') === st)
      .filter(r => !q || Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)));
    const k = this.sortKey();
    if (k) {
      const d = this.sortDir();
      rows = [...rows].sort((a, b) => String(a[k] ?? '').localeCompare(String(b[k] ?? ''), undefined, { numeric: true }) * d);
    }
    return rows;
  });

  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  readonly rows = computed(() => {
    const p = Math.min(this.page(), this.pages() - 1), n = this.pageSize();
    return this.filtered().slice(p * n, (p + 1) * n);
  });

  readonly isToday = computed(() => this.selectedDate().toDateString() === new Date().toDateString());

  ngOnInit() { this.get(); }

  // ================= API =================
  async get() {
    const v = this.formatDate(this.selectedDate());
    this.loading.set(true);
    this.clearFilters();
    this.loadError.set('');
    try {
      const r: any = await firstValueFrom(this.srv.getdata('hcare_', [{ T: 'dk1', V: v }, { T: 'c8', V: '22' }, { T: 'c10', V: '2' }] as tags[]));
      if (v !== this.formatDate(this.selectedDate())) return;
      if (r.Status == 1) {
        this.appointments.set(r.Data?.[0] ?? []);
      } else {
        this.appointments.set([]);
        this.loadError.set(r.Info || 'The server did not return the requests.');
        this.srv.openDialog('Home care', 'w', r.Info);
      }
    } catch (err: any) {
      if (v !== this.formatDate(this.selectedDate())) return;
      this.appointments.set([]);
      this.loadError.set('Check the connection and try again.');
      this.srv.openDialog('Home care', 'e', err?.message ?? 'Failed to load home care requests.');
    } finally {
      if (v === this.formatDate(this.selectedDate())) this.loading.set(false);
    }
  }

  open(r: Row) {
    const id = this.idKey() ? r[this.idKey()!] : Object.values(r)[0];
    this.selectedId.set(String(id));
    this.rowclicked.emit(id);
  }
  isSelected(r: Row) { return this.idKey() ? String(r[this.idKey()!]) === this.selectedId() : false; }

  // ================= date =================
  calendarChanged(value: Date | null) {
    if (!value) return;
    this.selectedDate.set(this.startOfDay(value));
    this.calOpen.set(false);
    this.get();
  }
  previousDay() { this.shift(-1); }
  nextDay() { this.shift(1); }
  today() { this.calendarChanged(new Date()); }
  private shift(n: number) { const d = this.selectedDate(); this.calendarChanged(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }

  // ================= filters =================
  setService(s: string | null) { this.service.set(this.service() === s ? null : s); this.status.set(null); this.page.set(0); }
  setStatus(s: string) { this.status.set(this.status() === s ? null : s); this.page.set(0); }
  setQuery(v: string) { this.query.set(v); this.page.set(0); }
  clearFilters() { this.service.set(null); this.status.set(null); this.query.set(''); this.page.set(0); }
  sortBy(k: string) {
    if (this.sortKey() === k) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(k); this.sortDir.set(1); }
  }
  setPageSize(n: number) { this.pageSize.set(n); this.page.set(0); }

  // ================= helpers =================
  serviceMeta(s: any) { return SERVICES[String(s ?? '').trim()] ?? SERVICE_DEFAULT; }
  label(k: string) {
    const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  tone(v: any) {
    const s = String(v ?? '').toLowerCase();
    if (/cancel|reject|fail|no.?show/.test(s)) return 'red';
    if (/complete|deliver|done|closed|collected/.test(s)) return 'green';
    if (/progress|transit|way|assigned|dispatch|started|accepted/.test(s)) return 'amber';
    if (/new|pending|request|open|await/.test(s)) return 'blue';
    return 'grey';
  }
  initials(name: string): string {
    if (!String(name ?? '').trim()) return '?';
    return String(name).trim().split(/\s+/).slice(0, 2).map(x => x.charAt(0)).join('').toUpperCase();
  }
  formatDate(date: Date): string {
    return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}/${date.getFullYear()}`;
  }
  private startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
}
