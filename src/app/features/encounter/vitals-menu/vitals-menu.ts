import { Component, OnChanges, OnDestroy, SimpleChanges, TemplateRef, ViewContainerRef, computed, effect, inject, input, linkedSignal, output, signal, untracked, viewChild } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import template from './vitals.json';          // saved shape: Key + Value only
import ranges from './vital-ranges.json';      // labels, units, normal + allowed ranges (never saved)
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { catchError, firstValueFrom } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab } from '../../../core/controls/ui/tabs';
import { GhoDialog, GhoDialogRef } from '../../../core/controls/ui/dialog';

/** Display + range settings for one vital (vital-ranges.json, never saved). */
export interface VitalDef {
  Key: string;
  Label: string;
  Icon: string;          // Material icon name
  Unit: string;
  Low: number | null;    // normal range, for High/Low flags
  High: number | null;
  Min: number;           // allowed range, blocks typos
  Max: number;
  Step: number;
}

/** One vital on screen: settings + value. */
export interface Vital extends VitalDef {
  Value: number | null;
}

/** The component's data (vitals merged with their settings). */
export interface VitalsData {
  VitalID: string | null;
  RecordedAt: string | null;
  RecordedBy: string;
  Bmi: number | null;
  Vitals: Vital[];
}

/** What is saved in the DB (vitals.json shape): values only. */
export interface SavedVitals {
  VitalID?: string | null;
  RecordedAt: string | null;
  RecordedBy: string;
  Bmi: number | null;
  Vitals: { Key: string; Value: number | null }[];
}

export const VITAL_DEFS = ranges as VitalDef[];

/** One vital as saved in a note at sign off (Key + Label only, no ranges). */
export interface NoteVital { Key: string; Label: string; Unit: string; Previous: string; Current: string; }

/** The visible vitals with their timestamp, taken at sign off. */
export interface NoteVitals { RecordedAt: string | null; Vitals: NoteVital[]; }

/** One badge: a vital with a value (BP shown as one badge). */
export interface VitalChip { key: string; icon: string; label: string; text: string; state: string; }

/** Trend of one vital across the analysed readings (oldest → newest). */
export interface VitalTrend {
  key: string; label: string; icon: string; unit: string;
  first: number; last: number; delta: number;
  direction: 'up' | 'down' | 'flat';
  status: 'improving' | 'worsening' | 'stable' | 'changed';   // 'changed' = no normal range (height, weight)
  inRangeFirst: boolean; inRangeLast: boolean;
  major: boolean;
  points: string;                                              // SVG polyline points for the sparkline
  readings: number;
}

export interface VitalsAnalysis {
  count: number; from: string | null; to: string | null;
  trends: VitalTrend[]; major: VitalTrend[];
}

/** How many recent readings the Analysis tab uses. */
export const ANALYSIS_TOP = 5;

/** Empty vitals: vitals.json values + vital-ranges.json settings. */
export function emptyVitals(): VitalsData {
  const t = structuredClone(template) as SavedVitals;
  return {
    VitalID: null,
    RecordedAt: t.RecordedAt,
    RecordedBy: t.RecordedBy,
    Bmi: t.Bmi,
    Vitals: VITAL_DEFS.map(d => ({ ...d, Value: t.Vitals.find(v => v.Key === d.Key)?.Value ?? null })),
  };
}

/** Strips settings before saving: only Key + Value (filled vitals) go to the DB. */
export function toSaved(d: VitalsData): SavedVitals {
  return {
    RecordedAt: d.RecordedAt,
    RecordedBy: d.RecordedBy,
    Bmi: d.Bmi,
    Vitals: d.Vitals.filter(v => v.Value != null && (v.Value as unknown) !== '').map(v => ({ Key: v.Key, Value: Number(v.Value) })),
  };
}

/**
 * Vitals for a patient:
 *  - badges next to the button = latest vitals (API c1 = 'latest'), reloaded on patient / vitalId change
 *  - button opens a popup with 2 tabs: "New vitals" (enter + save, never edit) and "History" (all vitals)
 *   <gs-vitals-menu [patientId]="mrn" [encounterId]="enc" [vitalId]="id" (postsave)="onVitalId($event)" />
 */
@Component({
  selector: 'gs-vitals-menu',
  imports: [DatePipe, NgTemplateOutlet, FormsModule, GhoIcon, GhoTabs, GhoTab],
  templateUrl: './vitals-menu.html',
  styleUrl: './vitals-menu.scss',
})
export class VitalsMenu implements OnChanges, OnDestroy {
  private srv = inject(GHOService);
  private vcr = inject(ViewContainerRef);
  private panel = viewChild.required<TemplateRef<unknown>>('panel');
  private readonly dialog = inject(GhoDialog);
  private panelRef: GhoDialogRef | null = null;
  tv: tags[] = [];
  patientId = input<string>('0');
  encounterId = input<string>('0');
  vitalIdIn = input<string>('0', { alias: 'vitalId' });
  vitalId = linkedSignal(() => this.vitalIdIn());
  /** Sent after Save with the new VitalID. */
  readonly postsave = output<string>();

  /** Optional saved data (object or JSON string). Missing keys are filled from vitals.json. */
  readonly value = input<VitalsData | string | null>(null);
  /** Optional: name saved in RecordedBy. */
  readonly recordedBy = input<string>('');
  /** Sent after Save with the full data object. */
  readonly saved = output<VitalsData>();

  /** Latest vitals, shown as badges next to the button. */
  readonly data = signal<VitalsData>(emptyVitals());
  readonly open = signal(false);
  readonly error = signal('');

  /** Popup tabs: 0 = New vitals, 1 = History, 2 = Analysis. */
  readonly tab = signal(0);
  readonly history = signal<VitalsData[]>([]);
  readonly historyLoading = signal(false);
  readonly expanded = signal<string | null>(null);   // VitalID (or index) of the open history row
  private historyFor = '';                            // patient the history was loaded for

  /** New entry while the popup is open (Cancel throws it away). */
  draft: VitalsData = emptyVitals();

  private latestReq = 0;

  constructor() {
    // patient or vitalId changes → reload latest vitals for the badges
    effect(() => {
      const pid = this.patientId();
      this.vitalId();
      untracked(() => this.getvital(pid));
    });
  }

  /** Only a new [value] replaces the data. */
  ngOnChanges(changes: SimpleChanges) {
    if (changes['value'] && this.value() != null) this.data.set(this.merge(this.value()));
  }

  // ================= open / close =================

  /** Opens the popup on the "New vitals" tab with an empty entry. Only Close, Cancel or Save close it. */
  show() {
    if (this.panelRef) return;
    this.draft = emptyVitals();
    this.error.set('');
    this.tab.set(0);
    this.expanded.set(null);
    this.panelRef = this.dialog.openTemplate(this.panel(), this.vcr, { bare: true, disableClose: true });
    this.panelRef.afterClosed().subscribe(() => { this.panelRef = null; this.open.set(false); });
    this.open.set(true);
  }

  cancel() {
    this.closePanel();
    this.error.set('');
  }

  private closePanel() {
    this.panelRef?.close();
  }

  ngOnDestroy() { this.closePanel(); }

  onTab(i: number) {
    this.tab.set(i);
    this.error.set('');
    if (i >= 1 && this.historyFor !== this.patientId()) this.getHistory();
  }

  toggleRow(id: string) {
    this.expanded.update(cur => cur === id ? null : id);
  }

  // ================= API =================

  /** Latest vitals of the patient → badges next to the button. */
  getvital(pid: string = this.patientId()) {
    const req = ++this.latestReq;
    if (!pid || pid == '0') { this.data.set(emptyVitals()); return; }

    this.tv = [];
    this.tv.push({ T: 'dk1', V: pid.toString() });
    this.tv.push({ T: 'c1', V: 'latest' });
    this.tv.push({ T: 'c10', V: '1.5' });
    this.srv
      .getdata('encounter', this.tv)
      .pipe(catchError((err) => { this.error.set('Unable to load vitals.'); throw err; }))
      .subscribe((r) => {
        if (req !== this.latestReq) return;                 // patient changed while loading
        if (r.Status == 1) {
          const row = r.Data?.[0]?.[0];
          this.data.set(row ? this.fromRow(row) : emptyVitals());
        } else {
          this.srv.openDialog('Consultation', 'w', r.Info);
        }
      });
  }

  /** All vitals of the patient → History tab (newest first). */
  getHistory() {
    const pid = this.patientId();
    if (!pid || pid == '0') { this.history.set([]); return; }

    this.historyLoading.set(true);
    this.tv = [];
    this.tv.push({ T: 'dk1', V: pid.toString() });
    this.tv.push({ T: 'c1', V: 'all' });
    this.tv.push({ T: 'c10', V: '1.5' });
    this.srv
      .getdata('encounter', this.tv)
      .pipe(catchError((err) => { this.historyLoading.set(false); this.error.set('Unable to load vitals history.'); throw err; }))
      .subscribe((r) => {
        this.historyLoading.set(false);
        if (pid !== this.patientId()) return;
        if (r.Status == 1) {
          const rows: any[] = r.Data?.[0] ?? [];
          const list = rows.map(x => this.fromRow(x))
            .sort((a, b) => (b.RecordedAt ?? '').localeCompare(a.RecordedAt ?? ''));
          this.history.set(list);
          this.historyFor = pid;
        } else {
          this.srv.openDialog('Consultation', 'w', r.Info);
        }
      });
  }

  /** Saves the entry as a NEW vitals record (never updates). */
  save() {
    const filled = this.draft.Vitals.filter(v => this.num(v.Value) != null).length;
    if (filled < 2) {
      this.error.set('Enter at least 2 vitals to save, or press Cancel.');
      return;
    }

    const bad = this.draft.Vitals.find(v => this.state(v) === 'invalid');
    if (bad) { this.error.set(`Check ${bad.Label}: allowed ${bad.Min}–${bad.Max}.`); return; }

    const result: VitalsData = {
      ...structuredClone(this.draft),
      VitalID: null,                                       // always a new record
      Bmi: this.bmi(this.draft),
      RecordedAt: new Date().toISOString(),
      RecordedBy: this.recordedBy() || this.draft.RecordedBy,
    };

    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.patientId().toString() });
    this.tv.push({ T: 'dk2', V: '0' });                    // '0' = insert new vitals
    this.tv.push({ T: 'c1', V: JSON.stringify(toSaved(result)) });   // values only, no ranges
    this.tv.push({ T: 'c2', V: this.encounterId().toString() });
    this.tv.push({ T: 'c3', V: "Encounter" });
    this.tv.push({ T: 'c10', V: '1.5' });

    this.srv
      .getdata('encounter', this.tv)
      .pipe(catchError((err) => { this.error.set('Save failed. Please try again.'); throw err; }))
      .subscribe((r) => {
        if (r.Status == 1) {
          const newId = String(r.Data?.[0]?.[0]?.id ?? '0');
          result.VitalID = newId;
          this.data.set(result);                             // badges show the new vitals at once
          this.history.update(h => [result, ...h]);          // history stays current without reloading
          this.saved.emit(result);
          this.closePanel();
          this.vitalId.set(newId);                           // effect reloads latest from server
          this.postsave.emit(newId);
        } else {
          this.srv.openDialog('Consultation', 'w', r.Info);
        }
      });
  }

  onEnter(e: Event) {
    e.preventDefault();
    this.save();
  }

  // ================= analysis (top 5 readings) =================

  /** Trends of the last ANALYSIS_TOP readings; major = left/entered normal range or a big change. */
  readonly analysis = computed<VitalsAnalysis>(() => {
    const recs = this.history().slice(0, ANALYSIS_TOP).reverse();     // oldest → newest
    const trends: VitalTrend[] = [];

    for (const def of VITAL_DEFS) {
      const vals = recs.map(r => this.get(r, def.Key)).filter((n): n is number => n != null);
      if (vals.length < 2) continue;

      const first = vals[0], last = vals[vals.length - 1];
      const delta = Math.round((last - first) * 10) / 10;
      const hasRange = def.Low != null && def.High != null;
      const dist = (x: number) => !hasRange ? 0 : x < def.Low! ? def.Low! - x : x > def.High! ? x - def.High! : 0;
      const inRangeFirst = dist(first) === 0, inRangeLast = dist(last) === 0;

      const span = hasRange ? def.High! - def.Low! : Math.abs(first);
      const big = hasRange ? Math.abs(delta) >= 0.2 * span : first !== 0 && Math.abs(delta) / Math.abs(first) >= 0.05;
      const direction = Math.abs(delta) < (span || 1) * 0.02 ? 'flat' : delta > 0 ? 'up' : 'down';

      let status: VitalTrend['status'];
      if (!hasRange) status = direction === 'flat' ? 'stable' : 'changed';
      else if (dist(last) < dist(first)) status = 'improving';
      else if (dist(last) > dist(first)) status = 'worsening';
      else status = 'stable';

      trends.push({
        key: def.Key, label: def.Label, icon: def.Icon, unit: def.Unit,
        first, last, delta, direction, status, inRangeFirst, inRangeLast,
        major: inRangeFirst !== inRangeLast || (big && status !== 'stable'),
        points: this.sparkline(vals), readings: vals.length,
      });
    }

    const rank = (t: VitalTrend) => (t.status === 'worsening' ? 0 : t.status === 'improving' ? 1 : 2);
    return {
      count: recs.length,
      from: recs[0]?.RecordedAt ?? null,
      to: recs[recs.length - 1]?.RecordedAt ?? null,
      trends,
      major: trends.filter(t => t.major).sort((a, b) => rank(a) - rank(b)),
    };
  });

  /** Values → SVG points in an 80×24 box. */
  private sparkline(vals: number[]): string {
    const w = 80, h = 24, min = Math.min(...vals), max = Math.max(...vals), r = max - min || 1;
    return vals.map((v, i) => `${Math.round((i / (vals.length - 1)) * w)},${Math.round(h - 2 - ((v - min) / r) * (h - 4))}`).join(' ');
  }

  trendIcon(t: VitalTrend): string {
    return t.direction === 'up' ? 'trending_up' : t.direction === 'down' ? 'trending_down' : 'trending_flat';
  }

  signed(n: number): string { return (n > 0 ? '+' : '') + n; }

  // ================= sign off snapshot =================

  /**
   * The vitals shown next to the button (latest record) as Key / Label / Unit / Previous / Current,
   * with the record's timestamp. Previous = the reading before it. Used by the notes at sign off.
   */
  async snapshot(): Promise<NoteVitals> {
    const cur = this.data();
    if (!this.hasData(cur)) return { RecordedAt: null, Vitals: [] };

    let list = this.history();
    if (this.historyFor !== this.patientId()) list = await this.loadHistory();
    const curAt = this.time(cur.RecordedAt);
    const prev = list.find(h => (h.VitalID || '') !== (cur.VitalID || '') && this.time(h.RecordedAt) < curAt) ?? null;

    const text = (d: VitalsData | null, key: string) => {
      if (!d) return '';
      if (key === 'BP') {
        const s = this.get(d, 'Systolic'), di = this.get(d, 'Diastolic');
        return s == null && di == null ? '' : `${s ?? '—'}/${di ?? '—'}`;
      }
      if (key === 'Bmi') { const b = d.Bmi ?? this.bmi(d); return b == null ? '' : String(b); }
      const n = this.get(d, key);
      return n == null ? '' : String(n);
    };

    const out: NoteVital[] = [];
    for (const c of this.chipsOf(cur)) {
      const def = VITAL_DEFS.find(v => v.Key === (c.key === 'BP' ? 'Systolic' : c.key));
      const label = c.key === 'BP' ? 'Blood pressure' : c.key === 'Bmi' ? 'BMI' : def?.Label ?? c.label;
      const unit = c.key === 'Bmi' ? 'kg/m²' : def?.Unit ?? '';
      out.push({ Key: c.key, Label: label, Unit: unit, Previous: text(prev, c.key), Current: text(cur, c.key) });
    }
    return { RecordedAt: cur.RecordedAt, Vitals: out };
  }

  /** History once, as a promise (same call as getHistory). */
  private async loadHistory(): Promise<VitalsData[]> {
    const pid = this.patientId();
    if (!pid || pid == '0') return [];
    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: pid.toString() });
    tv.push({ T: 'c1', V: 'all' });
    tv.push({ T: 'c10', V: '1.5' });
    try {
      const r = await firstValueFrom(this.srv.getdata('encounter', tv));
      if (r?.Status != 1) return [];
      const list = ((r.Data?.[0] ?? []) as any[]).map(x => this.fromRow(x))
        .sort((a, b) => this.time(b.RecordedAt) - this.time(a.RecordedAt));
      if (pid === this.patientId()) { this.history.set(list); this.historyFor = pid; }
      return list;
    } catch { return []; }
  }

  private time(x: string | null | undefined): number { const t = x ? Date.parse(x) : NaN; return Number.isFinite(t) ? t : 0; }

  // ================= helpers =================

  hint(v: Vital): string {
    return v.Low != null && v.High != null ? `Normal ${v.Low}–${v.High}` : '';
  }

  /** '' | 'low' | 'high' | 'invalid' */
  state(v: Vital): string {
    const n = this.num(v.Value);
    if (n == null) return '';
    if (n < v.Min || n > v.Max) return 'invalid';
    if (v.Low != null && n < v.Low) return 'low';
    if (v.High != null && n > v.High) return 'high';
    return '';
  }

  bmi(d: VitalsData): number | null {
    const h = this.get(d, 'Height'), w = this.get(d, 'Weight');
    return h && w ? Math.round((w / (h / 100) ** 2) * 10) / 10 : null;
  }

  /** True when at least one vital has a value. */
  hasData(d: VitalsData = this.data()): boolean {
    return d.Vitals.some(v => this.num(v.Value) != null);
  }

  /** Badges for the latest vitals (next to the button). */
  chips(): VitalChip[] { return this.chipsOf(this.data()); }

  /** Badges for any vitals record: only vitals with a value (BP as one badge, BMI when known). */
  chipsOf(d: VitalsData): VitalChip[] {
    const list = d.Vitals;
    const sys = list.find(v => v.Key === 'Systolic'), dia = list.find(v => v.Key === 'Diastolic');
    const out: VitalChip[] = [];

    for (const v of list) {
      if (v.Key === 'Diastolic' && sys) continue;            // shown inside the BP badge
      if (v.Key === 'Systolic' && dia) {
        const s = this.num(v.Value), di = this.num(dia.Value);
        if (s == null && di == null) continue;
        const st = [this.state(v), this.state(dia)];
        out.push({
          key: 'BP', icon: v.Icon, label: 'BP',
          text: `${s ?? '—'}/${di ?? '—'} ${v.Unit}`,
          state: st.includes('invalid') ? 'invalid' : st.find(x => x) ?? '',
        });
        continue;
      }
      const n = this.num(v.Value);
      if (n == null) continue;
      out.push({ key: v.Key, icon: v.Icon, label: v.Label, text: `${n} ${v.Unit}`, state: this.state(v) });
    }

    const b = d.Bmi ?? this.bmi(d);
    if (b != null) out.push({ key: 'Bmi', icon: 'accessibility_new', label: 'BMI', text: `${b}`, state: '' });
    return out;
  }

  /** Number of High / Low vitals in a record. */
  alertCount(d: VitalsData = this.data()): number {
    return d.Vitals.filter(v => ['low', 'high'].includes(this.state(v))).length;
  }

  private get(d: VitalsData, key: string): number | null {
    return this.num(d.Vitals.find(v => v.Key === key)?.Value);
  }

  private num(x: unknown): number | null {
    if (x === null || x === undefined || x === '') return null;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }

  /** One API row → VitalsData. Row may be the JSON itself, or columns with the JSON inside. */
  private fromRow(row: any): VitalsData {
    let d: any = null;
    try { d = this.srv.toJson(row); } catch { d = null; }   // bad JSON in the column
    const v = this.merge(d);
    v.VitalID = String(d?.VitalID ?? row?.VitalID ?? row?.id ?? v.VitalID ?? '');
    v.RecordedAt = v.RecordedAt ?? row?.RecordedAt ?? row?.CreatedDate ?? null;
    v.RecordedBy = v.RecordedBy || row?.RecordedBy || row?.UserName || '';
    return v;
  }

  /** Saved values + vital-ranges.json: settings always come from the file (any old ranges in the DB are ignored). */
  private merge(saved: VitalsData | string | null): VitalsData {
    const base = emptyVitals();
    let s: any = saved;
    if (typeof s === 'string') { try { s = JSON.parse(s); } catch { s = null; } }
    if (!s || typeof s !== 'object') return base;

    const old: any[] = Array.isArray(s.Vitals) ? s.Vitals : [];
    return {
      VitalID: s.VitalID ?? null,
      RecordedAt: s.RecordedAt ?? null,
      RecordedBy: s.RecordedBy ?? '',
      Bmi: this.num(s.Bmi),
      Vitals: base.Vitals.map(v => ({ ...v, Value: this.num(old.find(o => o?.Key === v.Key)?.Value) })),
    };
  }
}
