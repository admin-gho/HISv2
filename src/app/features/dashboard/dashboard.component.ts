import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { GHOService } from '../../services/ghosrvs';
import { tags } from '../../model/ghomodel';
import { ApptBooking } from '../appointments/appointmentbooking/booking';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { AuthService } from '../../core/auth/auth.service';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoDatePop } from '../../core/controls/ui/date-pop';

/** dash Data[0][0] */
type Tiles = Record<string, any>;

interface Kpi { key: string; prev: string; label: string; icon: string; tone: string; route: string; money?: boolean; }
interface Slice { label: string; value: number; color: string; pct: number; dash: string; offset: number; }

/** Tile row: dash Data[0][0] keys (value / previous day). */
const KPIS: Kpi[] = [
  { key: 'opd', prev: 'prvopd', label: 'OPD consultations', icon: 'medical_services', tone: 'blue', route: '/appointments' },
  { key: 'outlab', prev: 'prvoutlab', label: 'External lab orders', icon: 'biotech', tone: 'violet', route: '/laboratory' },
  { key: 'ips', prev: 'prvips', label: 'IPD patients', icon: 'bed', tone: 'teal', route: '/inpatients' },
  { key: 'hc', prev: 'prvhc', label: 'Home care requests', icon: 'home_health', tone: 'amber', route: '/homecare' },
  { key: 'pay', prev: 'prvpay', label: 'Revenue', icon: 'payments', tone: 'green', route: '/invoice', money: true },
];

const SUMMARY = [
  { label: 'Registrations', key: 'registrations', icon: 'person_add' },
  { label: 'Appointments', key: 'opd', icon: 'event' },
  { label: 'Admissions', key: 'admissions', icon: 'login' },
  { label: 'Discharges', key: 'discharges', icon: 'logout' },
  { label: 'Payments collected', key: 'revenue', icon: 'account_balance_wallet', money: true },
];

const PALETTE = ['#2563eb', '#0d9488', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16', '#ec4899'];

/** Area chart drawing box (SVG units). */
const CW = 600, CH = 180, PAD = { l: 34, r: 10, t: 12, b: 24 };

@Component({
  selector: 'gho-dashboard',
  standalone: true,
  imports: [DatePipe, DecimalPipe, GhoIcon, ApptBooking, GHODataWindow, GhoDatePop],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private srv = inject(GHOService);
  private router = inject(Router);
  private auth = inject(AuthService);
  editoj = viewChild<GHODataWindow>('editoj');

  readonly kpis = KPIS;
  readonly summary = SUMMARY;

  // ---------- state ----------
  readonly date = signal(this.startOfDay(new Date()));
  readonly loading = signal(false);
  readonly apptLoading = signal(false);
  readonly error = signal('');
  readonly calOpen = signal(false);

  readonly tiles = signal<Tiles>({});
  readonly opd = signal<any[]>([]);              // Data[1]: hrs, cnt
  readonly homecare = signal<any[]>([]);         // Data[2]: typ, cnt
  readonly byDept = signal<any[]>([]);           // Data[3]: departmentName, AppointmentsCount
  readonly doctors = signal<any[]>([]);          // Data[4]: departmentName, PresentCount, AbsentCount, DoctorCount
  readonly appts = signal<any[]>([]);            // dwops c10 14

  // blades
  readonly isAppointment = signal(false);
  readonly isEdit = signal(false);

  // ---------- header ----------
  readonly isToday = computed(() => this.sameDay(this.date(), new Date()));
  readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });

  // ---------- KPI change vs previous day ----------
  delta(k: Kpi): { pct: number | null; dir: 'up' | 'down' | 'flat' } {
    const now = this.num(this.tiles()[k.key]), prev = this.num(this.tiles()[k.prev]);
    if (!prev) return { pct: now ? null : 0, dir: now ? 'up' : 'flat' };
    const pct = Math.round(((now - prev) / prev) * 100);
    return { pct: Math.abs(pct), dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
  }

  // ---------- OPD by hour: area chart ----------
  readonly cw = CW; readonly ch = CH; readonly pad = PAD;
  readonly hover = signal<number | null>(null);
  readonly opdChart = computed(() => {
    const rows = this.opd().map(r => ({ x: String(r.hrs ?? ''), y: this.num(r.cnt) }));
    const total = rows.reduce((a, r) => a + r.y, 0);
    if (!rows.length) return null;
    const max = this.niceStep(Math.max(...rows.map(r => r.y), 1) / 4) * 4;   // 4 round steps
    const w = CW - PAD.l - PAD.r, h = CH - PAD.t - PAD.b;
    const step = rows.length > 1 ? w / (rows.length - 1) : 0;
    const pts = rows.map((r, i) => ({ ...r, px: PAD.l + (rows.length > 1 ? i * step : w / 2), py: PAD.t + h - (r.y / max) * h }));
    const line = this.smooth(pts.map(p => [p.px, p.py]));
    const base = PAD.t + h;
    const area = `${line} L ${pts[pts.length - 1].px} ${base} L ${pts[0].px} ${base} Z`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ v: Math.round(max * f), y: PAD.t + h - f * h }));
    const peak = pts.reduce((a, p) => (p.y > a.y ? p : a), pts[0]);
    const labelEvery = Math.ceil(rows.length / 10);
    return { pts, line, area, ticks, total, peak, step: step || w, labelEvery };
  });

  // ---------- home care: donut ----------
  readonly donut = computed(() => {
    const rows = this.homecare().map(r => ({ label: String(r.typ ?? '—'), value: this.num(r.cnt) })).filter(r => r.value > 0);
    const total = rows.reduce((a, r) => a + r.value, 0);
    const C = 2 * Math.PI * 42;
    let acc = 0;
    const slices: Slice[] = rows.map((r, i) => {
      const len = total ? (r.value / total) * C : 0;
      const s: Slice = { ...r, color: PALETTE[i % PALETTE.length], pct: total ? Math.round((r.value / total) * 100) : 0,
        dash: `${Math.max(len - 1.5, 0)} ${C}`, offset: -acc };
      acc += len;
      return s;
    });
    return { slices, total };
  });

  // ---------- appointments by department ----------
  readonly deptAll = signal(false);
  readonly deptBars = computed(() => {
    const rows = this.byDept()
      .map(r => ({ label: String(r.departmentName ?? '—'), value: this.num(r.AppointmentsCount) }))
      .sort((a, b) => b.value - a.value);
    const max = Math.max(...rows.map(r => r.value), 1);
    return { rows: (this.deptAll() ? rows : rows.slice(0, 7)).map(r => ({ ...r, pct: (r.value / max) * 100 })), more: rows.length > 7 };
  });

  // ---------- doctors by department ----------
  readonly docRows = computed(() => this.doctors().map(r => {
    const present = this.num(r.PresentCount), absent = this.num(r.AbsentCount);
    const total = Math.max(this.num(r.DoctorCount), present + absent);
    return { name: String(r.departmentName ?? '—'), present, absent, other: Math.max(total - present - absent, 0), total };
  }).sort((a, b) => b.total - a.total));
  readonly docTotals = computed(() => this.docRows().reduce(
    (a, r) => ({ present: a.present + r.present, absent: a.absent + r.absent, total: a.total + r.total }), { present: 0, absent: 0, total: 0 }));

  // ---------- today's appointments ----------
  readonly apptQuery = signal('');
  readonly apptPage = signal(0);
  readonly pageSize = 8;
  /** Id column (hidden; sent on row click). */
  readonly idKey = computed(() => Object.keys(this.appts()[0] ?? {}).find(k => /^(id|appointmentid|apptid|i)$/i.test(k)) ?? null);
  readonly apptCols = computed(() => Object.keys(this.appts()[0] ?? {}).filter(k => k !== this.idKey() && !k.startsWith('_')));
  readonly apptFiltered = computed(() => {
    const q = this.apptQuery().trim().toLowerCase();
    return q ? this.appts().filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q))) : this.appts();
  });
  readonly apptPages = computed(() => Math.max(1, Math.ceil(this.apptFiltered().length / this.pageSize)));
  readonly apptRows = computed(() => {
    const p = Math.min(this.apptPage(), this.apptPages() - 1);
    return this.apptFiltered().slice(p * this.pageSize, (p + 1) * this.pageSize);
  });

  ngOnInit() {
    if (!this.auth.isLoggedIn()) {
      this.auth.logout();
      this.router.navigateByUrl('/login');
      return;
    }
    this.refresh();
  }

  // ================= data =================
  refresh() {
    const day = this.formatDate(this.date());
    this.loadDashboard(day);
    this.loadAppointments(day);
  }

  private async loadDashboard(day: string) {
    this.loading.set(true);
    this.error.set('');
    try {
      const r: any = await firstValueFrom(this.srv.getdata('dash', [{ T: 'dk1', V: day }] as tags[]));
      if (day !== this.formatDate(this.date())) return;            // date changed meanwhile
      if (r?.Status != null && r.Status != 1) { this.error.set(r?.Info || 'Could not load the dashboard.'); return; }
      const d = r?.Data ?? [];
      this.tiles.set(d[0]?.[0] ?? {});
      this.opd.set(d[1] ?? []);
      this.homecare.set(d[2] ?? []);
      this.byDept.set(d[3] ?? []);
      this.doctors.set(d[4] ?? []);
    } catch (err: any) {
      this.error.set(err?.message ?? 'Could not load the dashboard.');
    } finally {
      if (day === this.formatDate(this.date())) this.loading.set(false);
    }
  }

  private async loadAppointments(day: string) {
    this.apptLoading.set(true);
    const tv: tags[] = [{ T: 'dk1', V: day }, { T: 'c1', V: 'A' }, { T: 'c10', V: '14' }];
    try {
      const r: any = await firstValueFrom(this.srv.getdata('dwops', tv));
      if (day !== this.formatDate(this.date())) return;
      this.appts.set(Array.isArray(r?.Data?.[0]) ? r.Data[0] : []);
      this.apptPage.set(0);
    } catch {
      this.appts.set([]);
    } finally {
      if (day === this.formatDate(this.date())) this.apptLoading.set(false);
    }
  }

  // ================= date =================
  pickDate(d: Date | null) {
    if (!d) return;
    this.date.set(this.startOfDay(d));
    this.calOpen.set(false);
    this.refresh();
  }
  shiftDay(n: number) { const d = this.date(); this.pickDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  goToday() { this.pickDate(new Date()); }

  // ================= actions =================
  navigateTo(route: string) { this.router.navigateByUrl(route); }
  openHomeCareService() { this.router.navigate(['/homecare']); }
  createAppointment() { this.isAppointment.set(true); }

  openAddPatient() {
    this.isEdit.set(true);
    setTimeout(() => this.editoj()?.retrievedata('patient', 'Patient', 'xx', '0'));
  }
  closeEdit() { this.isEdit.set(false); }
  onPatientSaveSuccess(data: any) {
    if (!data?.[0]) console.error('Patient ID not found:', data);
    this.refresh();
  }

  onAppointmentRowClick(row: any) {
    const id = this.idKey() ? row[this.idKey()!] : row;
    sessionStorage.setItem('appointmentId', String(id));
    this.router.navigate(['/appointments'], { queryParams: { appointmentId: id } });
  }

  setApptQuery(v: string) { this.apptQuery.set(v); this.apptPage.set(0); }

  // ================= helpers =================
  value(key: string) { return this.tiles()[key] ?? 0; }
  /** Column header from the SQL alias: "PatientName" / "patient_name" → "Patient name". */
  colLabel(k: string) {
    const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  isStatus(k: string) { return /status/i.test(k); }
  statusTone(v: any) {
    const s = String(v ?? '').toLowerCase();
    return /cancel|no.?show|absent/.test(s) ? 'red' : /complete|done|closed|paid/.test(s) ? 'green'
      : /progress|check|arrived|waiting/.test(s) ? 'amber' : 'blue';
  }
  initials(v: any) { return String(v ?? '').trim().split(/\s+/).slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase(); }

  private num(v: any) { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
  /** Round axis step: 1, 2, 5, 10 × 10ⁿ (whole numbers only). */
  private niceStep(v: number) {
    if (v <= 1) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  /** Smooth path through points (monotone-ish Catmull-Rom). */
  private smooth(p: number[][]) {
    if (p.length < 2) return p.length ? `M ${p[0][0]} ${p[0][1]}` : '';
    let d = `M ${p[0][0]} ${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      const bottom = CH - PAD.b;
      d += ` C ${c1[0]} ${Math.min(c1[1], bottom)}, ${c2[0]} ${Math.min(c2[1], bottom)}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  }
  private formatDate(d: Date) {
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
  }
  private startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  private sameDay(a: Date, b: Date) { return a.toDateString() === b.toDateString(); }
}
