import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import {
  Chart, EncounterItem, HISTORY_ORDER, HistoryItem, Insight, LabSeries, Level, Section, VITAL_DEFS, VitalSeries, VitalsReading,
  chart, derived, encounterFromRow, historyFromRow, historyInsights, labFromRow, labInsights, labSeries, readingFromRow,
  sortInsights, vitalInsights, vitalLevel, vitalSeries,
} from './ci-rules';
import { GhoIcon } from '../../../core/controls/ui/icon';

type Tab = 'overview' | Section;
type LabFilter = 'all' | 'abnormal' | 'critical';
interface Part { loading: boolean; error: string; ready: boolean; }
const idle = (): Part => ({ loading: false, error: '', ready: false });

/**
 * Clinical intelligence for one patient: automated insights, vitals analysis, lab analysis, history.
 *
 *   <app-clinical-intelligence [patientId]="patientId()" [patientName]="info().patient" [ageSex]="info().ageGender"
 *                              (openEncounter)="..." (openLab)="..." />
 *
 * Data (each part loads on its own; a missing one shows an empty state):
 *   vitals      encounter dk1 = patient, c1 'all', c10 1.5   (same call as the vitals menu history)
 *   encounters  encounter dk1 = patient, c10 1.3              (same call as the encounter list)
 *   labs        encounter dk1 = patient, c10 1.8              (NEW — see README for the SQL)
 *   history     encounter dk1 = patient, c10 1.9              (NEW — see README for the SQL)
 */
@Component({
  selector: 'app-clinical-intelligence',
  standalone: true,
  imports: [DatePipe, DecimalPipe, GhoIcon],
  templateUrl: './clinical-intelligence.html',
  styleUrl: './clinical-intelligence.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClinicalIntelligence {
  private srv = inject(GHOService);

  readonly patientId = input<string>('0');
  readonly patientName = input<string>('');
  readonly ageSex = input<string>('');
  /** c10 modes, in case your procedure uses other numbers. */
  readonly labsMode = input<string>('1.8');
  readonly historyMode = input<string>('1.9');

  readonly openEncounter = output<string>();
  readonly openLab = output<string>();

  // ---------- raw data ----------
  readonly readings = signal<VitalsReading[]>([]);
  readonly labRows = signal<ReturnType<typeof labFromRow>[]>([]);
  readonly history = signal<HistoryItem[]>([]);
  readonly encounters = signal<EncounterItem[]>([]);
  readonly part = signal<Record<'vitals' | 'labs' | 'history' | 'encounters', Part>>(
    { vitals: idle(), labs: idle(), history: idle(), encounters: idle() });
  readonly updatedAt = signal<Date | null>(null);

  // ---------- UI ----------
  readonly tab = signal<Tab>('overview');
  readonly vitalKey = signal<string>('Systolic');
  readonly labFilter = signal<LabFilter>('all');
  readonly labQuery = signal('');
  readonly labKey = signal<string | null>(null);
  readonly showAllInsights = signal(false);

  readonly loading = computed(() => Object.values(this.part()).some(p => p.loading));

  // ---------- vitals ----------
  readonly vSeries = computed<VitalSeries[]>(() => vitalSeries(this.readings()));
  readonly latestReading = computed(() => [...this.readings()].sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0)).pop() ?? null);
  readonly derived = computed(() => derived(this.latestReading()));
  /** Tiles: BP shown as one tile (systolic + diastolic). */
  readonly vitalTiles = computed(() => this.vSeries().filter(s => s.key !== 'Diastolic' && s.key !== 'Height'));
  readonly selectedVital = computed(() => this.vSeries().find(s => s.key === this.vitalKey()) ?? this.vSeries()[0] ?? null);
  readonly vitalRows = computed(() => [...this.readings()].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0)).slice(0, 20));
  readonly vitalCols = computed(() => VITAL_DEFS.filter(d => this.readings().some(r => r.values[d.Key] !== null)));
  readonly vitalsOut = computed(() => this.vSeries().filter(s => s.level !== 'normal' && s.level !== 'none').length);

  // ---------- labs ----------
  readonly lSeries = computed<LabSeries[]>(() => labSeries(this.labRows()));
  readonly labsAbnormal = computed(() => this.lSeries().filter(s => s.level === 'high' || s.level === 'low' || s.level === 'critical'));
  readonly labsCritical = computed(() => this.lSeries().filter(s => s.level === 'critical'));
  readonly labGroups = computed(() => {
    const q = this.labQuery().trim().toLowerCase(), f = this.labFilter();
    const list = this.lSeries().filter(s =>
      (f === 'all' || (f === 'critical' ? s.level === 'critical' : s.level !== 'normal' && s.level !== 'none')) &&
      (!q || `${s.panel} ${s.name}`.toLowerCase().includes(q)));
    const groups = new Map<string, LabSeries[]>();
    for (const s of list) (groups.get(s.panel) ?? groups.set(s.panel, []).get(s.panel)!).push(s);
    return [...groups].map(([panel, items]) => ({ panel, items, date: items.reduce<Date | null>((d, s) => (s.latest.at && (!d || s.latest.at > d) ? s.latest.at : d), null) }));
  });
  readonly selectedLab = computed(() => this.lSeries().find(s => s.key === this.labKey()) ?? null);
  readonly lastLabDate = computed(() => this.labRows().reduce<Date | null>((d, r) => (r.at && (!d || r.at > d) ? r.at : d), null));

  // ---------- history ----------
  readonly historyGroups = computed(() => {
    const m = new Map<string, HistoryItem[]>();
    for (const h of this.history()) (m.get(h.category) ?? m.set(h.category, []).get(h.category)!).push(h);
    const order = (c: string) => { const i = HISTORY_ORDER.indexOf(c); return i < 0 ? 99 : i; };
    return [...m].sort((a, b) => order(a[0]) - order(b[0])).map(([category, items]) => ({ category, items, icon: this.catIcon(category) }));
  });
  readonly allergies = computed(() => this.history().filter(h => h.category === 'Allergies' && !/inactive|resolved/i.test(h.status)));
  readonly conditions = computed(() => this.history().filter(h => h.category === 'Conditions' && !/inactive|resolved/i.test(h.status)));

  /** Encounters + lab result days + vitals, newest first, grouped by month. */
  readonly timeline = computed(() => {
    type Ev = { at: Date | null; kind: 'encounter' | 'labs' | 'vitals'; icon: string; title: string; sub: string; id?: string; done?: boolean };
    const ev: Ev[] = this.encounters().map(e => ({ at: e.at, kind: 'encounter', icon: 'medical_services', title: e.type, sub: e.doctor, id: e.id, done: e.done }));
    const labDays = new Map<string, { at: Date | null; panels: Set<string>; abnormal: number }>();
    for (const r of this.labRows()) {
      const k = r.at ? r.at.toDateString() : 'none';
      const d = labDays.get(k) ?? labDays.set(k, { at: r.at, panels: new Set(), abnormal: 0 }).get(k)!;
      d.panels.add(r.panel);
    }
    for (const s of this.lSeries()) for (const p of s.points) {
      if (p.level === 'high' || p.level === 'low' || p.level === 'critical') { const d = labDays.get(p.at ? p.at.toDateString() : 'none'); if (d) d.abnormal++; }
    }
    for (const d of labDays.values()) ev.push({ at: d.at, kind: 'labs', icon: 'biotech', title: [...d.panels].join(', '), sub: d.abnormal ? `${d.abnormal} abnormal result${d.abnormal > 1 ? 's' : ''}` : 'All in range' });
    for (const r of this.readings()) {
      const out = VITAL_DEFS.filter(d => { const v = r.values[d.Key]; return v !== null && v !== undefined && ['high', 'low', 'critical'].includes(this.vitalLevelOf(d.Key, v)); }).map(d => d.Label);
      ev.push({ at: r.at, kind: 'vitals', icon: 'monitor_heart', title: 'Vitals recorded', sub: out.length ? `Out of range: ${out.join(', ')}` : 'All in range' + (r.by ? ` · ${r.by}` : '') });
    }
    ev.sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
    const months: { label: string; items: Ev[] }[] = [];
    for (const e of ev.slice(0, 60)) {
      const label = e.at ? e.at.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'No date';
      (months.find(m => m.label === label) ?? (months.push({ label, items: [] }), months[months.length - 1])).items.push(e);
    }
    return months;
  });
  readonly visits12m = computed(() => { const t = Date.now() - 365 * 86400000; return this.encounters().filter(e => e.at && e.at.getTime() >= t).length; });
  readonly lastVisit = computed(() => this.encounters().reduce<Date | null>((d, e) => (e.at && (!d || e.at > d) ? e.at : d), null));

  // ---------- insights ----------
  readonly insights = computed<Insight[]>(() => sortInsights([
    ...vitalInsights(this.vSeries(), this.readings()),
    ...labInsights(this.lSeries()),
    ...historyInsights(this.history(), this.encounters()),
  ]));
  readonly criticalCount = computed(() => this.insights().filter(i => i.severity === 'critical').length);
  readonly shownInsights = computed(() => (this.showAllInsights() ? this.insights() : this.insights().slice(0, 6)));

  constructor() {
    effect(() => { const id = this.patientId(); untracked(() => this.load(id)); });
  }

  // ================= data =================
  load(id: string = this.patientId()) {
    this.readings.set([]); this.labRows.set([]); this.history.set([]); this.encounters.set([]);
    this.labKey.set(null);
    if (!id || id === '0') return;
    this.fetch('vitals', id, [{ T: 'c1', V: 'all' }, { T: 'c10', V: '1.5' }], rows =>
      this.readings.set(rows.map(r => readingFromRow(r, x => this.srv.toJson(x)))));
    this.fetch('encounters', id, [{ T: 'c10', V: '1.3' }], rows => this.encounters.set(rows.map(encounterFromRow)));
    this.fetch('labs', id, [{ T: 'c10', V: this.labsMode() }], rows => this.labRows.set(rows.map(labFromRow)));
    this.fetch('history', id, [{ T: 'c10', V: this.historyMode() }], rows => this.history.set(rows.map(historyFromRow).filter(h => h.item)));
  }

  private async fetch(key: 'vitals' | 'labs' | 'history' | 'encounters', id: string, extra: tags[], apply: (rows: any[]) => void) {
    this.setPart(key, { loading: true, error: '', ready: false });
    try {
      const r: any = await firstValueFrom(this.srv.getdata('encounter', [{ T: 'dk1', V: String(id) }, ...extra] as tags[]));
      if (id !== this.patientId()) return;                    // patient changed while loading
      if (r?.Status != 1) { this.setPart(key, { loading: false, error: r?.Info || 'Not available', ready: true }); return; }
      apply(Array.isArray(r.Data?.[0]) ? r.Data[0] : []);
      this.setPart(key, { loading: false, error: '', ready: true });
      this.updatedAt.set(new Date());
    } catch (err: any) {
      if (id !== this.patientId()) return;
      this.setPart(key, { loading: false, error: err?.message ?? 'Not available', ready: true });
    }
  }
  private setPart(key: 'vitals' | 'labs' | 'history' | 'encounters', p: Part) { this.part.update(x => ({ ...x, [key]: p })); }

  // ================= actions =================
  goInsight(i: Insight) {
    this.tab.set(i.section);
    if (i.section === 'vitals' && i.key) this.vitalKey.set(i.key);
    if (i.section === 'labs' && i.key) this.labKey.set(i.key);
  }
  pickVital(key: string) { this.vitalKey.set(key); }
  pickLab(s: LabSeries) { this.labKey.set(this.labKey() === s.key ? null : s.key); }

  // ================= view helpers =================
  vitalLevelOf(key: string, v: number | null): Level { return vitalLevel(key, v); }
  bp(): { sys: VitalSeries | null; dia: VitalSeries | null } {
    return { sys: this.vSeries().find(s => s.key === 'Systolic') ?? null, dia: this.vSeries().find(s => s.key === 'Diastolic') ?? null };
  }
  spark(s: VitalSeries): Chart | null {
    return chart(s.points.slice(-12).map(p => ({ v: p.v })), s.def.Low, s.def.High, 120, 34, 3);
  }
  /** Blood pressure: systolic and diastolic share one scale and the same reading slots. */
  private bpScale(s: VitalSeries) {
    const dia = this.bp().dia;
    if (s.key !== 'Systolic' || !dia) return undefined;
    const all = [...s.points.slice(-30).map(p => p.v), ...dia.points.slice(-30).map(p => p.v), ...(dia.def.Low !== null ? [dia.def.Low] : [])];
    return { min: Math.min(...all), max: Math.max(...all) };
  }
  bigChart(s: VitalSeries): Chart | null {
    return chart(s.points.slice(-30).map(p => ({ v: p.v, level: this.vitalLevelOf(s.key, p.v), label: `${p.v} ${s.def.Unit}` })),
      s.def.Low, s.def.High, 600, 180, 14, this.bpScale(s));
  }
  /** Diastolic line on the systolic chart, matched by reading time. */
  diaChart(s: VitalSeries): Chart | null {
    const dia = this.bp().dia, scale = this.bpScale(s);
    if (!dia || !scale) return null;
    const slots = s.points.slice(-30).map(p => {
      const d = dia.points.find(x => (x.at?.getTime() ?? -1) === (p.at?.getTime() ?? -2));
      return { v: d ? d.v : null, level: this.vitalLevelOf('Diastolic', d?.v ?? null), label: d ? `${d.v} mmHg` : '' };
    });
    const c = chart(slots, s.def.Low, s.def.High, 600, 180, 14, scale);
    return c ? { ...c, area: '' } : null;
  }
  labSpark(s: LabSeries): Chart | null {
    return s.points.filter(p => p.v !== null).length > 1 ? chart(s.points.slice(-10).map(p => ({ v: p.v })), s.low, s.high, 90, 26, 3) : null;
  }
  labChart(s: LabSeries): Chart | null {
    return chart(s.points.map(p => ({ v: p.v, level: p.level, label: `${p.v ?? p.text} ${s.unit}` })), s.low, s.high, 600, 160, 14);
  }
  isInactive(status: string) { return /inactive|resolved|stopped|discontinu/i.test(status ?? ''); }
  levelText(l: Level) { return l === 'critical' ? 'Critical' : l === 'high' ? 'High' : l === 'low' ? 'Low' : l === 'normal' ? 'Normal' : '—'; }
  trendIcon(t: string) { return t === 'up' ? 'trending_up' : t === 'down' ? 'trending_down' : t === 'flat' ? 'trending_flat' : ''; }
  sevIcon(s: string) { return s === 'critical' ? 'error' : s === 'warn' ? 'warning' : s === 'good' ? 'check_circle' : 'info'; }
  catIcon(c: string) {
    return ({ Allergies: 'warning', Conditions: 'medical_information', Medications: 'medication', Surgeries: 'healing', 'Family history': 'family_restroom',
      'Social history': 'self_improvement', Immunizations: 'vaccines' } as Record<string, string>)[c] ?? 'list';
  }
  fmt(v: number | null | undefined, step = 1) { return v === null || v === undefined ? '—' : step < 1 ? String(Number(v.toFixed(1))) : String(Math.round(v)); }
  signed(v: number | null) { return v === null ? '' : (v > 0 ? '+' : '') + Number(v.toFixed(2)); }
}
