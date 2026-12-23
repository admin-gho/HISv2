import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { PatientDashboardComponent } from './patient-overview/patient-overview';
import { PatientInfoVerical } from './patient-info-vertical/patient-info-vertical';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoDob } from '../../core/controls/ui/dob';
import { GhoPop } from '../../core/controls/ui/pop';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../core/controls/ui/tabs';

type Gender = 'All' | 'Male' | 'Female';

/** One search result (column names from the patient search are mapped by name). */
export interface PatientRow {
  id: string;
  name: string;
  birthDate: string;     // ISO or as returned
  age: string;
  gender: string;
  phone: string;
  country: string;
}

@Component({
  standalone: true,
  selector: 'patients',
  imports: [
    DatePipe, GhoIcon, GhoDob, GhoPop, GhoTabs, GhoTab, GhoTabLabel, GHODataWindow, PatientDashboardComponent,
    PatientInfoVerical
  ],
  templateUrl: './patient.html',
  styleUrl: './patient.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Patients implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  srv = inject(GHOService);

  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
  /** "Book" on a result row. */
  bookAppointment = output<PatientRow>();

  private editoj = viewChild<GHODataWindow>('editoj');

  // ---------- tabs / selected patient ----------
  idx = signal(0);
  patientid = signal('0');
  patientPreviewUrl = signal<string | null>(null);

  // ---------- search ----------
  query = signal('');
  dob = signal('');               // yyyy-MM-dd or '' when not set

  /** Year, month and day are picked in one popup (<gho-dob>, as in core/controls/date). */
  dobOpen = signal(false);
  dobDate = computed(() => {
    const [y, m, d] = this.dob().split('-').map(Number);
    return y ? new Date(y, m - 1, d) : null;          // local date, so the day never shifts
  });
  gender = signal<Gender>('All');
  readonly genders: { value: Gender; icon: string }[] = [
    { value: 'All', icon: 'groups' }, { value: 'Male', icon: 'male' }, { value: 'Female', icon: 'female' },
  ];

  rows = signal<PatientRow[]>([]);
  loading = signal(false);
  searched = signal(false);       // a search has run (empty state vs. start state)
  lastQuery = signal('');
  error = signal('');
  blade = signal(false);

  /** Gender filter is applied on the rows already returned. */
  results = computed(() => {
    const g = this.gender();
    return g === 'All' ? this.rows() : this.rows().filter(r => r.gender.toLowerCase().startsWith(g[0].toLowerCase()));
  });
  canSearch = computed(() => !!this.query().trim() || !!this.dob());

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const queryPatientId = params.get('patientId');
      const selectedId = queryPatientId || sessionStorage.getItem('patientId');
      if (selectedId && selectedId !== '0') {
        sessionStorage.removeItem('patientId');
        if (queryPatientId) {
          this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
        }
        this.getp(selectedId);
      }
    });
  }

  // ---------- search ----------
  /**
   * Patient search: getdata('helper'), c1 (Alpha1) = name or phone as typed, c2 (Alpha2) = date of birth yyyy-MM-dd, c10 = 10.1.
   * The procedure decides whether c1 is a phone number (digits) or a name.
   */
  async search() {
    if (!this.canSearch() || this.loading()) return;
    const q = this.query().trim();
    const tv: tags[] = [];
    tv.push({ T: 'c1', V: q });
    tv.push({ T: 'c2', V: this.dob() });
    tv.push({ T: 'c10', V: '10.1' });

    this.loading.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.srv.getdata('helper', tv));
      if (r?.Status == 1) {
        this.rows.set(((r.Data?.[0] ?? []) as any[]).map(x => this.rowFrom(x)));
      } else {
        this.rows.set([]);
        this.error.set(r?.Info || 'Search failed. Please try again.');
      }
    } catch (e: any) {
      this.rows.set([]);
      this.error.set(e?.message ?? 'Search failed. Please try again.');
    } finally {
      this.lastQuery.set(q || (this.dob() ? 'that date of birth' : ''));
      this.searched.set(true);
      this.loading.set(false);
    }
  }

  setDob(d: Date) {
    const two = (n: number) => String(n).padStart(2, '0');
    this.dob.set(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`);
    this.dobOpen.set(false);
  }

  clearSearch() {
    this.query.set('');
    this.dob.set('');
    this.gender.set('All');
    this.rows.set([]);
    this.searched.set(false);
    this.error.set('');
  }

  // ---------- patient ----------
  clear() { this.patientid.set('0'); }

  async getp(k: string): Promise<void> {
    if (!k || k === '0') return;
    this.patientid.set(String(k));
    this.idx.set(1);
  }

  /** New patient → gho-dw editor (tag 'patient'); saved → open that patient. */
  newPatient() {
    this.editoj()?.retrievedata('patient', 'New patient', '0', '0');
    this.blade.set(true);
  }

  onPatientSaved(e: any) {
    this.blade.set(false);
    const id = Array.isArray(e) ? e[0] : e;
    if (id && String(id) !== '0') this.getp(String(id));
    else if (this.searched()) this.search();
  }

  onPatientPreviewChanged(url: string | null): void { this.patientPreviewUrl.set(url); }
  onPatientImageUploaded(_success: boolean): void { /* image shows on next load */ }

  // ---------- view helpers ----------
  initials(name: string): string {
    const p = name.trim().split(/\s+/).filter(Boolean);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '?';
  }

  /** 'm' | 'f' | '' for the avatar colour. */
  g(gender: string): string {
    const s = gender.trim().toLowerCase();
    return s.startsWith('f') ? 'f' : s.startsWith('m') ? 'm' : '';
  }

  /** "JAISON BOBY" → "Jaison Boby" (names stored in capitals read easier). */
  title(name: string): string {
    return name === name.toUpperCase() ? name.toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase()) : name;
  }

  /** Splits the name around the searched text so the match can be highlighted. */
  parts(name: string): { pre: string; hit: string; post: string } {
    const n = this.title(name), q = this.lastQuery().trim();
    const i = q ? n.toLowerCase().indexOf(q.toLowerCase()) : -1;
    return i < 0 ? { pre: n, hit: '', post: '' } : { pre: n.slice(0, i), hit: n.slice(i, i + q.length), post: n.slice(i + q.length) };
  }

  /** 2483961573 → 248 396 1573, 8089597958 → 80895 97958 (by country). */
  phone(r: PatientRow): string {
    const d = r.phone.replace(/\D/g, '');
    if (d.length !== 10) return r.phone;
    return /india/i.test(r.country) ? `${d.slice(0, 5)} ${d.slice(5)}` : `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  }

  isDate(v: string): boolean { return !Number.isNaN(Date.parse(v)); }

  // ---------- row mapping ----------
  private pick(x: any, ...keys: string[]): string {
    for (const k of keys) {
      const hit = Object.keys(x).find(c => c.replace(/[\s_]/g, '').toLowerCase() === k.toLowerCase());
      if (hit && x[hit] != null && String(x[hit]).trim() !== '') return String(x[hit]).trim();
    }
    return '';
  }

  private rowFrom(x: any): PatientRow {
    const birth = this.pick(x, 'BirthDate', 'DOB', 'DateOfBirth');
    let age = this.pick(x, 'Age');
    if (!age && this.isDate(birth)) {
      const b = new Date(birth), n = new Date();
      age = String(n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0));
    }
    const name = this.pick(x, 'Name', 'PatientName', 'FullName')
      || [this.pick(x, 'FirstName'), this.pick(x, 'LastName')].filter(Boolean).join(' ');
    return {
      id: this.pick(x, 'ID', 'PatientID', 'PatientId', 'MRN'),
      name,
      birthDate: birth,
      age,
      gender: this.pick(x, 'Gender', 'Sex'),
      phone: this.pick(x, 'Phone', 'Mobile', 'PhoneNumber'),
      country: this.pick(x, 'CountryOfResidence', 'Country'),
    };
  }
}
