import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { Payments } from '../../../core/controls/payment/payment';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../core/controls/ui/date-pop';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

type Row = Record<string, any>;
interface Bar { label: string; value: number; pct: number; cum: number; }

/** Columns never shown in the invoice table. */
const HIDDEN = /^(id|invoiceid|invid|patientid|doctorid|_.*)$/i;
/** Money columns: right aligned and formatted. */
const MONEY = /amount|total|paid|due|balance|net|gross|discount|tax|price|rate|fee|pending/i;

@Component({
  selector: 'invoices',
  standalone: true,
  imports: [DatePipe, GhoIcon, Payments, GhoDatePop, GhoLoadError],
  templateUrl: './invoice.html',
  styleUrls: ['./invoice.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Invoices implements OnInit {
  private srv = inject(GHOService);
  private money$ = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  // ---------- list (acct c1 1 c10 20) ----------
  readonly selectedDate = signal(this.startOfDay(new Date()));
  readonly loading = signal(false);
  readonly stat = signal<Row>({});           // Data[0][0]: TotalInv, Total, Paid, PaidPercent, Pending, duepercent
  readonly ds = signal<Row[]>([]);           // Data[1]: invoices
  readonly depts = signal<Row[]>([]);        // Data[2]: by service
  readonly drs = signal<Row[]>([]);          // Data[3]: by doctor
  readonly calOpen = signal(false);
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');

  // filters
  readonly query = signal('');
  readonly source = signal<string | null>(null);   // Source chips
  readonly status = signal<string | null>(null);
  readonly doctor = signal<string | null>(null);
  readonly page = signal(0);
  readonly pageSize = signal(15);
  readonly sortKey = signal<string | null>(null);
  readonly sortDir = signal<1 | -1>(1);

  // ---------- detail (acct c1 2 c10 20) ----------
  readonly id = signal('0');
  readonly selected = signal<Row | null>(null);
  readonly detailOpen = signal(false);
  readonly detailLoading = signal(false);
  readonly dtl = signal<Row[]>([]);          // Data[0]: ProductName, Amount …
  readonly pay = signal<Row[]>([]);          // Data[1]: PayMode, PayDate, Amount, Account, FullBillNo, CreatedBy
  readonly isPayment = signal(false);

  // ---------- derived: columns ----------
  readonly cols = computed(() => Object.keys(this.ds()[0] ?? {}).filter(k => !HIDDEN.test(k)));
  readonly idKey = computed(() => Object.keys(this.ds()[0] ?? {}).find(k => /^(id|invoiceid|invid)$/i.test(k)) ?? this.col(/invoice\s*#|inv\s*no|invoice\s*no|bill\s*no/i));
  readonly sourceKey = computed(() => this.col(/^source$/i));
  readonly statusKey = computed(() => this.col(/status/i));
  readonly doctorKey = computed(() => this.col(/doctor|^dr$|provider/i));
  readonly invNoKey = computed(() => this.col(/invoice\s*#|inv\s*no|invoice\s*no|bill\s*no|^invoice$/i));
  readonly patientKey = computed(() => this.col(/patient|^name$/i));
  readonly dateKey = computed(() => this.col(/date/i));
  readonly dueKey = computed(() => this.col(/^due$|balance|pending/i));
  readonly amountKey = computed(() => this.col(/^amount$|^total$|net/i));
  readonly paidKey = computed(() => this.col(/^paid$/i));

  /** Chip groups with counts (from all rows of the day). */
  readonly chips = computed(() => {
    const groups: { key: 'source' | 'status' | 'doctor'; label: string; col: string | null }[] = [
      { key: 'source', label: 'Source', col: this.sourceKey() },
      { key: 'status', label: 'Status', col: this.statusKey() },
      { key: 'doctor', label: 'Doctor', col: this.doctorKey() },
    ];
    return groups.filter(g => g.col).map(g => {
      const counts = new Map<string, number>();
      for (const r of this.ds()) { const v = String(r[g.col!] ?? '').trim() || '—'; counts.set(v, (counts.get(v) ?? 0) + 1); }
      return { ...g, items: [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count) };
    }).filter(g => g.items.length > 1 || g.key === 'source');
  });

  readonly anyFilter = computed(() => !!(this.query() || this.source() || this.status() || this.doctor()));

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const f = (key: string | null, v: string | null) => (r: Row) => !key || !v || (String(r[key] ?? '').trim() || '—') === v;
    let rows = this.ds()
      .filter(f(this.sourceKey(), this.source()))
      .filter(f(this.statusKey(), this.status()))
      .filter(f(this.doctorKey(), this.doctor()))
      .filter(r => !q || Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)));
    const k = this.sortKey();
    if (k) {
      const dir = this.sortDir(), money = this.isMoney(k);
      rows = [...rows].sort((a, b) => {
        const x = money ? this.num(a[k]) : String(a[k] ?? ''), y = money ? this.num(b[k]) : String(b[k] ?? '');
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
    }
    return rows;
  });

  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  readonly rows = computed(() => {
    const p = Math.min(this.page(), this.pages() - 1), n = this.pageSize();
    return this.filtered().slice(p * n, (p + 1) * n);
  });
  /** Totals of the money columns for the filtered rows (table footer). */
  readonly totals = computed(() => {
    const t: Record<string, number> = {};
    for (const c of this.cols()) if (this.isMoney(c)) t[c] = this.filtered().reduce((s, r) => s + this.num(r[c]), 0);
    return t;
  });

  // ---------- tiles ----------
  readonly paidPct = computed(() => this.clampPct(this.stat()['PaidPercent'], this.stat()['Paid'], this.stat()['Total']));
  readonly duePct = computed(() => this.clampPct(this.stat()['duepercent'], this.stat()['Pending'], this.stat()['Total']));

  // ---------- breakdown bars ----------
  readonly serviceBars = computed(() => this.bars(this.depts()));
  readonly doctorBars = computed(() => this.bars(this.drs()));

  // ---------- detail totals ----------
  readonly itemCols = computed(() => Object.keys(this.dtl()[0] ?? {}).filter(k => !/id$/i.test(k)));
  readonly itemsTotal = computed(() => {
    const k = Object.keys(this.dtl()[0] ?? {}).find(c => /^amount$|^total$|net/i.test(c));
    return k ? this.dtl().reduce((s, r) => s + this.num(r[k]), 0) : null;
  });
  readonly payTotal = computed(() => this.pay().reduce((s, r) => s + this.num(r['Amount']), 0));
  readonly selDue = computed(() => {
    const r = this.selected(), k = this.dueKey();
    if (r && k) return this.num(r[k]);
    const amt = r && this.amountKey() ? this.num(r[this.amountKey()!]) : this.itemsTotal() ?? 0;
    return Math.max(amt - this.payTotal(), 0);
  });

  readonly isToday = computed(() => this.selectedDate().toDateString() === new Date().toDateString());

  ngOnInit() { this.get(); }

  // ================= API =================
  async get() {
    const day = this.formatDate(this.selectedDate());
    this.loading.set(true);
    this.clearFilters();
    this.loadError.set('');
    try {
      const r: any = await firstValueFrom(this.srv.getdata('acct', [{ T: 'dk1', V: day }, { T: 'c1', V: '1' }, { T: 'c10', V: '20' }] as tags[]));
      if (day !== this.formatDate(this.selectedDate())) return;
      if (r.Status == 1) {
        this.stat.set(r.Data?.[0]?.[0] ?? {});
        this.ds.set(r.Data?.[1] ?? []);
        this.depts.set(r.Data?.[2] ?? []);
        this.drs.set(r.Data?.[3] ?? []);
      } else {
        this.stat.set({}); this.ds.set([]); this.depts.set([]); this.drs.set([]);
        this.loadError.set(r.Info || 'The server did not return the invoices.');
        this.srv.openDialog('Invoices', 'w', r.Info);
      }
    } catch (err: any) {
      if (day !== this.formatDate(this.selectedDate())) return;
      this.stat.set({}); this.ds.set([]); this.depts.set([]); this.drs.set([]);
      this.loadError.set('Check the connection and try again.');
      this.srv.openDialog('Invoices', 'e', err?.message ?? 'Failed to load invoices.');
    } finally {
      if (day === this.formatDate(this.selectedDate())) this.loading.set(false);
    }
  }

  async rowclicked(row: Row) {
    const v = this.idKey() ? row[this.idKey()!] : null;
    if (v === undefined || v === null || v === '') return;
    this.id.set(String(v));
    this.selected.set(row);
    this.dtl.set([]); this.pay.set([]);
    this.detailOpen.set(true);
    await this.loadDetail();
  }

  private async loadDetail() {
    const v = this.id();
    this.detailLoading.set(true);
    try {
      const r: any = await firstValueFrom(this.srv.getdata('acct', [{ T: 'dk1', V: v }, { T: 'c1', V: '2' }, { T: 'c10', V: '20' }] as tags[]));
      if (v !== this.id()) return;
      if (r.Status == 1) {
        this.dtl.set(r.Data?.[0] ?? []);
        this.pay.set(r.Data?.[1] ?? []);
      } else {
        this.srv.openDialog('Invoice Detail', 'w', r.Info);
      }
    } catch (err: any) {
      this.srv.openDialog('Invoice Detail', 'e', err?.message ?? 'Failed to load Invoice Info.');
    } finally {
      if (v === this.id()) this.detailLoading.set(false);
    }
  }

  closeDetail() { this.detailOpen.set(false); this.isPayment.set(false); }
  /** Payment panel closed: reload the invoice and the day (paid / due changed). */
  closePayment() { this.isPayment.set(false); this.loadDetail(); this.refreshKeepFilters(); }

  private async refreshKeepFilters() {
    const keep = { q: this.query(), s: this.source(), st: this.status(), d: this.doctor() };
    await this.get();
    this.query.set(keep.q); this.source.set(keep.s); this.status.set(keep.st); this.doctor.set(keep.d);
  }

  // ================= date =================
  calendarChanged(value: Date | null) {
    if (!value) return;
    this.selectedDate.set(this.startOfDay(value));
    this.calOpen.set(false);
    this.get();
  }
  shiftDay(n: number) { const d = this.selectedDate(); this.calendarChanged(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  goToday() { this.calendarChanged(new Date()); }

  // ================= filters / table =================
  toggle(group: 'source' | 'status' | 'doctor', v: string) {
    const s = this[group];
    s.set(s() === v ? null : v);
    this.page.set(0);
  }
  isOn(group: 'source' | 'status' | 'doctor', v: string) { return this[group]() === v; }
  setQuery(v: string) { this.query.set(v); this.page.set(0); }
  clearFilters() { this.query.set(''); this.source.set(null); this.status.set(null); this.doctor.set(null); this.page.set(0); }
  sortBy(k: string) {
    if (this.sortKey() === k) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(k); this.sortDir.set(this.isMoney(k) ? -1 : 1); }
  }
  setPageSize(n: number) { this.pageSize.set(n); this.page.set(0); }

  // ================= helpers =================
  isMoney(k: string) { return MONEY.test(k) && !/percent|%|count|qty/i.test(k); }
  isStatus(k: string) { return /status/i.test(k); }
  isDue(k: string) { return k === this.dueKey(); }
  money(v: any) {
    if (v === null || v === undefined || v === '') return '—';
    const n = Number(String(v).replace(/[^\d.-]/g, ''));
    return isFinite(n) && String(v).trim() !== '' ? this.money$.format(n) : String(v);
  }
  num(v: any) { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
  label(k: string) {
    const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  tone(v: any) {
    const s = String(v ?? '').toLowerCase();
    if (/cancel|void|refund|reject/.test(s)) return 'grey';
    if (/^paid|complete|settled|closed/.test(s)) return 'green';
    if (/partial/.test(s)) return 'amber';
    if (/due|pending|unpaid|open|overdue/.test(s)) return 'red';
    return 'blue';
  }
  initials(v: any) { return String(v ?? '').replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase(); }
  payIcon(mode: any) {
    const m = String(mode ?? '').toLowerCase();
    return /card|credit|debit/.test(m) ? 'credit_card' : /cash/.test(m) ? 'payments' : /upi|online|net|wallet|transfer|bank/.test(m) ? 'account_balance' : /cheque|check/.test(m) ? 'receipt' : 'paid';
  }
  value(r: Row | null, k: string | null) { return r && k ? r[k] : ''; }

  private col(re: RegExp): string | null { return Object.keys(this.ds()[0] ?? {}).find(k => re.test(k)) ?? null; }
  /** label = first text column, value = first numeric column (sorted, with cumulative % for the pareto view). */
  private bars(rows: Row[]): Bar[] {
    if (!rows.length) return [];
    const keys = Object.keys(rows[0]);
    const valKey = keys.find(k => typeof rows[0][k] === 'number' && !/id$|count/i.test(k)) ?? keys.find(k => typeof rows[0][k] === 'number');
    const lblKey = keys.find(k => k !== valKey && typeof rows[0][k] === 'string') ?? keys[0];
    if (!valKey) return [];
    const list = rows.map(r => ({ label: String(r[lblKey] ?? '—'), value: this.num(r[valKey]) })).sort((a, b) => b.value - a.value);
    const max = Math.max(...list.map(x => x.value), 1), total = list.reduce((s, x) => s + x.value, 0) || 1;
    let acc = 0;
    return list.map(x => { acc += x.value; return { ...x, pct: (x.value / max) * 100, cum: Math.round((acc / total) * 100) }; });
  }
  private clampPct(pct: any, part: any, total: any) {
    const p = pct !== undefined && pct !== null && pct !== '' ? this.num(pct) : (this.num(total) ? (this.num(part) / this.num(total)) * 100 : 0);
    return Math.max(0, Math.min(100, Math.round(p)));
  }
  formatDate(date: Date): string {
    return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}/${date.getFullYear()}`;
  }
  private startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
}
