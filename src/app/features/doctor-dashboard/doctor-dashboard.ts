import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { DoctorHome } from '../encounter/doctor-home/doctor-home';

/** One stat card: value + previous-day value from the stats row, and where a click goes. */
interface StatCard {
  key: string;          // column in Data[0][0]
  prev: string;         // previous-day column
  label: string;
  icon: string;
  route: string;        // navigateTo() key
  tone: 'blue' | 'violet' | 'teal';
}

const CARDS: StatCard[] = [
  { key: 'opd', prev: 'prvapts', label: 'Consultations', icon: 'medical_services', route: 'opd', tone: 'blue' },
  { key: 'outlab', prev: 'prvoutlab', label: 'External lab orders', icon: 'biotech', route: 'externallaborders', tone: 'violet' },
  { key: 'ips', prev: 'prvips', label: 'IPD patients', icon: 'hotel', route: 'ipd', tone: 'teal' },
];

const ROUTES: Record<string, string> = {
  opd: '/appointments',
  externallaborders: '/laboratory',
  ipd: '/inpatients',
  homecare: '/homecare',
  revenue: '/invoice',
};

@Component({
  selector: 'app-doctor-dashboard',
  imports: [DoctorHome],
  templateUrl: './doctor-dashboard.html',
  styleUrl: './doctor-dashboard.scss',
  host: { '(document:keydown.escape)': 'fullScreen.set(false)' },
})
export class DoctorDashboard implements OnInit {
  private srv = inject(GHOService);
  private router = inject(Router);

  /** Optional: shown in the greeting. */
  readonly doctorName = input('');

  readonly cards = CARDS;
  readonly date = signal(startOfDay(new Date()));
  readonly view = signal<'day' | 'week'>('day');
  /** Schedule expanded to fill the whole page (Esc closes). */
  readonly fullScreen = signal(false);
  readonly statistics = signal<Record<string, any> | null>(null);
  readonly appointmentData = signal<any[]>([]);       // Data[1] (kept for charts)
  readonly loading = signal(false);
  readonly error = signal('');

  readonly isToday = computed(() => this.date().getTime() === startOfDay(new Date()).getTime());
  readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });
  /** yyyy-MM-dd for the date input. */
  readonly dateValue = computed(() => ymd(this.date()));

  ngOnInit(): void {
    this.getDashContent();
  }

  // ================= data =================

  /** Stats for the selected day: getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = 2). */
  async getDashContent(date: Date = this.date()) {
    const tv: tags[] = [
      { T: 'dk1', V: formatDate(date) },
      { T: 'c10', V: '1' },
    ];
    this.loading.set(true);
    this.error.set('');
    try {
      const r: any = await firstValueFrom(this.srv.getdata('doctorappointments', tv));
      if (date !== this.date()) return;                       // day changed while loading
      this.statistics.set(r?.Data?.[0]?.[0] ?? {});
      this.appointmentData.set(r?.Data?.[1] ?? []);
    } catch (err: any) {
      this.error.set(err?.message ?? 'Failed to load the dashboard.');
    } finally {
      this.loading.set(false);
    }
  }

  // ================= date =================

  setDate(d: Date) {
    this.date.set(startOfDay(d));
    this.getDashContent();
  }
  shiftDay(days: number) {
    const d = new Date(this.date()); d.setDate(d.getDate() + days); this.setDate(d);
  }
  goToday() { this.setDate(new Date()); }
  onDateInput(value: string) {
    if (!value) return;
    const [y, m, d] = value.split('-').map(Number);
    this.setDate(new Date(y, m - 1, d));
  }
  /** Kept for gho-date-picker (MM/dd/yyyy). */
  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    this.setDate(new Date(Number(year), Number(month) - 1, Number(day)));
  }

  // ================= cards =================

  value(c: StatCard): number | null { return num(this.statistics()?.[c.key]); }
  previous(c: StatCard): number | null { return num(this.statistics()?.[c.prev]); }
  /** Change vs previous day. */
  delta(c: StatCard): number | null {
    const v = this.value(c), p = this.previous(c);
    return v === null || p === null ? null : v - p;
  }
  trend(c: StatCard): 'up' | 'down' | 'same' | null {
    const d = this.delta(c);
    return d === null ? null : d > 0 ? 'up' : d < 0 ? 'down' : 'same';
  }

  // ================= navigation =================

  navigateTo(page: string): void {
    const route = ROUTES[page];
    if (route) this.router.navigateByUrl(route);
  }

  onAppointmentRowClick(row: any): void {
    sessionStorage.setItem('appointmentId', row);
    this.router.navigate(['/appointments'], { queryParams: { appointmentId: row } });
  }
}

function startOfDay(d: Date): Date { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** MM/dd/yyyy for the API. */
function formatDate(d: Date): string {
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
}
function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
