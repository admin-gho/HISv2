import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import {
  AdminStatus, ChartAdmin, ChartMed, FREQUENCIES, INSTRUCTION_GROUPS, ROUTES, SlotState, TIME_OPTIONS,
  activeAt, at, continuedOn, dayKey, defaultTimes, dosesPerDay, isPrn, joinTimes, parseDate, parseTimes, slotState, splitList,
  therapyDay, timesFor,
} from './drug-chart.rules';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoMenu } from '../../../core/controls/ui/menu';
import { GhoModal } from '../../../core/controls/ui/modal';

type Filter = 'active' | 'stopped' | 'all';
type DialogKind = 'give' | 'continue' | 'stop' | 'add';

interface Slot { time: string; state: SlotState; admin?: ChartAdmin; }
interface Row { med: ChartMed; prn: boolean; stopped: boolean; slots: Slot[]; prnDoses: ChartAdmin[]; day: number; continued: boolean; }

interface DialogState {
  kind: DialogKind;
  med: ChartMed | null;
  time: string;                 // scheduled time ('' = PRN / unscheduled)
  status: AdminStatus;
  givenAt: string;              // "HH:mm"
  dose: string;
  instructedBy: string;
  notes: string;
  reason: string;
  // add medication
  drug: string; route: string; frequency: string; times: string; startDate: string; instructions: string; prn: boolean;
}

/**
 * Inpatient drug chart (MAR).
 *   <app-drug-chart [admissionId]="enc.id" [patientId]="mrn" patientName="…" ageSex="54 F" bed="W2-14"
 *                   allergies="Penicillin" [userName]="me" [doctors]="['Dr. Rao', 'Dr. Iyer']" />
 * Data: getdata('ipdrugchart') — dk1 admission, c10 1 list (dk2 day) / 1.1 give / 1.2 continue / 1.3 stop / 1.4 add.
 */
@Component({
  selector: 'app-drug-chart',
  standalone: true,
  imports: [DatePipe, NgTemplateOutlet, GhoIcon, GhoMenu, GhoModal],
  templateUrl: './drug-chart.html',
  styleUrl: './drug-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeDialog()' },
})
export class DrugChart {
  private srv = inject(GHOService);

  // ---------- inputs / outputs ----------
  admissionId = input<string>('');
  patientId = input<string>('');
  patientName = input<string>('');
  ageSex = input<string>('');
  bed = input<string>('');
  allergies = input<string>('');
  /** Signed-in nurse / doctor: shown as "Given by", default for "Instructed by" on doctors' screens. */
  userName = input<string>('');
  /** Names for the "Instructed by" list (free text still allowed). */
  doctors = input<string[]>([]);
  /** Fired after any change (give / continue / stop / add). */
  changed = output<void>();

  readonly frequencies = FREQUENCIES;
  readonly routes = ROUTES;
  readonly timeOptions = TIME_OPTIONS;
  readonly instructionGroups = INSTRUCTION_GROUPS;

  // ---------- state ----------
  day = signal(dayKey(new Date()));
  now = signal(new Date());
  filter = signal<Filter>('active');
  search = signal('');
  meds = signal<ChartMed[]>([]);
  admins = signal<ChartAdmin[]>([]);
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  toast = signal('');
  dialog = signal<DialogState | null>(null);
  dialogError = signal('');

  isToday = computed(() => this.day() === dayKey(this.now()));
  isFuture = computed(() => this.day() > dayKey(this.now()));

  /** Rows for the selected day after filter + search. */
  rows = computed<Row[]>(() => {
    const day = this.day(), now = this.now(), q = this.search().trim().toLowerCase(), f = this.filter();
    const byMed = new Map<number, ChartAdmin[]>();
    for (const a of this.admins()) (byMed.get(a.DrugChartId) ?? byMed.set(a.DrugChartId, []).get(a.DrugChartId)!).push(a);
    const dayEnd = at(day, '23:59');

    return this.meds()
      .filter(m => {
        const stopped = m.Status === 'Stopped';
        if (f === 'active' && stopped && !this.stoppedOn(m, day)) return false;
        if (f === 'stopped' && !stopped) return false;
        const start = parseDate(m.StartDate);
        if (start && start > dayEnd) return false;                       // not started yet on that day
        return !q || `${m.DrugName} ${m.Dose} ${m.Route} ${m.Frequency} ${m.PrescribedBy}`.toLowerCase().includes(q);
      })
      .map(m => {
        const list = byMed.get(m.DrugChartId) ?? [];
        const prn = isPrn(m);
        const slots: Slot[] = timesFor(m).map(t => {
          const admin = list.find(a => a.ScheduledTime === t);
          return { time: t, state: slotState(m, day, t, admin, now), admin };
        });
        return {
          med: m, prn, stopped: m.Status === 'Stopped', slots,
          prnDoses: list.filter(a => !a.ScheduledTime || !slots.some(s => s.time === a.ScheduledTime)),
          day: therapyDay(m, day), continued: continuedOn(m, day),
        };
      })
      .sort((a, b) => Number(a.stopped) - Number(b.stopped) || Number(a.prn) - Number(b.prn) || a.med.DrugName.localeCompare(b.med.DrugName));
  });

  scheduledRows = computed(() => this.rows().filter(r => !r.prn));
  prnList = computed(() => this.rows().filter(r => r.prn));

  /** All scheduled times of the visible rows → grid columns. */
  columns = computed(() => [...new Set(this.rows().flatMap(r => r.slots.map(s => s.time)))].sort());

  counts = computed(() => {
    const all = this.meds(), day = this.day();
    const active = all.filter(m => m.Status !== 'Stopped').length;
    let due = 0, overdue = 0, given = 0;
    for (const r of this.rows()) for (const s of r.slots) {
      if (s.state === 'due') due++; else if (s.state === 'overdue') overdue++; else if (s.state === 'given') given++;
    }
    const review = all.filter(m => m.Status !== 'Stopped' && !continuedOn(m, day)).length;
    return { active, stopped: all.length - active, all: all.length, due, overdue, given, review };
  });

  /** Names offered in "Instructed by". */
  instructors = computed(() => {
    const names = [...this.doctors(), ...this.meds().map(m => m.PrescribedBy), ...this.meds().map(m => m.LastContinuedBy ?? '')];
    return [...new Set(names.map(n => String(n ?? '').trim()).filter(Boolean))].sort();
  });

  constructor() {
    effect(() => { this.admissionId(); this.day(); untracked(() => this.load()); });
    // keep due / overdue current
    const t = setInterval(() => this.now.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  // ---------- data ----------
  async load() {
    const id = this.admissionId();
    this.error.set('');
    if (!id || id === '0') { this.meds.set([]); this.admins.set([]); return; }
    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: id });
    tv.push({ T: 'dk2', V: this.day() });
    tv.push({ T: 'c10', V: '1' });
    this.loading.set(true);
    try {
      const day = this.day();
      const r = await firstValueFrom(this.srv.getdata('ipdrugchart', tv));
      if (day !== this.day() || id !== this.admissionId()) return;
      if (r?.Status == 1) {
        this.meds.set((r.Data?.[0] ?? []).map((m: any) => this.medFrom(m)));
        this.admins.set((r.Data?.[1] ?? []).map((a: any) => this.adminFrom(a)));
      } else {
        this.error.set(r?.Info || 'Unable to load the drug chart.');
      }
    } catch (e: any) {
      this.error.set(e?.message ?? 'Unable to load the drug chart.');
    } finally {
      this.loading.set(false);
    }
  }

  private async send(mode: string, body: Record<string, unknown>): Promise<boolean> {
    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: this.admissionId() });
    tv.push({ T: 'dk2', V: this.patientId() });
    tv.push({ T: 'c1', V: JSON.stringify(body) });
    tv.push({ T: 'c10', V: mode });
    this.saving.set(true);
    this.dialogError.set('');
    try {
      const r = await firstValueFrom(this.srv.getdata('ipdrugchart', tv));
      if (r?.Status == 1) return true;
      this.dialogError.set(r?.Info || 'Could not save. Please try again.');
      return false;
    } catch (e: any) {
      this.dialogError.set(e?.message ?? 'Could not save. Please try again.');
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- date ----------
  shiftDay(n: number) {
    const d = at(this.day(), '12:00');
    d.setDate(d.getDate() + n);
    this.day.set(dayKey(d));
  }
  today() { this.day.set(dayKey(new Date())); this.now.set(new Date()); }
  pickDay(v: string) { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) this.day.set(v); }

  // ---------- dialogs ----------
  private blank(kind: DialogKind, med: ChartMed | null): DialogState {
    const n = new Date();
    return {
      kind, med, time: '', status: 'Given', givenAt: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`,
      dose: med?.Dose ?? '', instructedBy: med?.LastContinuedBy || med?.PrescribedBy || '', notes: '', reason: '',
      drug: '', route: 'PO', frequency: 'BD', times: joinTimes(defaultTimes('BD')), startDate: dayKey(n), instructions: '', prn: false,
    };
  }

  /** Click a dose cell (or "Give" for PRN). */
  openGive(row: Row, slot: Slot | null) {
    if (this.isFuture() || slot?.admin || (slot && (slot.state === 'stopped' || slot.state === 'off'))) return;
    if (row.stopped && !slot) return;
    const d = this.blank('give', row.med);
    d.time = slot?.time ?? '';
    this.dialogError.set('');
    this.dialog.set(d);
  }
  openContinue(m: ChartMed) { this.dialogError.set(''); this.dialog.set(this.blank('continue', m)); }
  openStop(m: ChartMed) { this.dialogError.set(''); const d = this.blank('stop', m); d.instructedBy = ''; this.dialog.set(d); }
  openAdd() { this.dialogError.set(''); const d = this.blank('add', null); d.instructedBy = ''; this.dialog.set(d); }
  closeDialog() { if (!this.saving()) this.dialog.set(null); }

  patch(p: Partial<DialogState>) { this.dialog.update(d => (d ? { ...d, ...p } : d)); }

  // ---------- add medication: times + instructions buttons ----------
  /** Times in the Times box (valid HH:mm only). */
  pickedTimes = computed(() => parseTimes(this.dialog()?.times));
  /** Default times of the selected frequency. */
  freqDefaults = computed(() => defaultTimes(this.dialog()?.frequency ?? ''));
  /** Buttons: the frequency's defaults first, then the common times. */
  timeButtons = computed(() => [...new Set([...this.freqDefaults(), ...this.timeOptions, ...this.pickedTimes()])].sort());
  /** "BD is usually 2 times a day — 3 selected" */
  timesWarning = computed(() => {
    const d = this.dialog();
    if (!d) return '';
    const want = dosesPerDay(d.frequency), got = this.pickedTimes().length;
    if (!want) return '';
    if (!got) return `No times selected — ${d.frequency} defaults will be used.`;
    return got !== want ? `${d.frequency} is usually ${want} time${want > 1 ? 's' : ''} a day — ${got} selected.` : '';
  });

  /** Frequency changed → its default times go into the Times box. */
  setFrequency(f: string) { this.patch({ frequency: f, times: joinTimes(defaultTimes(f)), prn: f === 'PRN' }); }
  useDefaultTimes() { this.patch({ times: joinTimes(this.freqDefaults()) }); }
  hasTime(t: string): boolean { return this.pickedTimes().includes(t); }

  /** Click adds the time to the box, click again removes it. Typed times are kept. */
  toggleTime(t: string) {
    const list = this.pickedTimes();
    this.patch({ times: joinTimes(list.includes(t) ? list.filter(x => x !== t) : [...list, t]) });
  }

  hasInstruction(x: string): boolean {
    const k = x.toLowerCase();
    return splitList(this.dialog()?.instructions).some(i => i.toLowerCase() === k);
  }

  /** Click adds the instruction to the box, click again removes it. Typed text is kept. */
  toggleInstruction(x: string) {
    const k = x.toLowerCase(), list = splitList(this.dialog()?.instructions);
    const next = list.some(i => i.toLowerCase() === k) ? list.filter(i => i.toLowerCase() !== k) : [...list, x];
    this.patch({ instructions: next.join(', ') });
  }

  /** Required fields per dialog. */
  dialogValid = computed(() => {
    const d = this.dialog();
    if (!d) return false;
    if (!d.instructedBy.trim()) return false;
    if (d.kind === 'give') return !!d.givenAt && (d.status === 'Given' ? !!d.dose.trim() : !!d.notes.trim());
    if (d.kind === 'stop') return !!d.reason.trim();
    if (d.kind === 'add') return !!d.drug.trim() && !!d.dose.trim() && !!d.route && !!d.frequency && !!d.startDate;
    return true;
  });

  async submit() {
    const d = this.dialog();
    if (!d || !this.dialogValid() || this.saving()) return;
    let ok = false, msg = '';
    const by = this.userName();
    if (d.kind === 'give') {
      ok = await this.send('1.1', {
        DrugChartId: d.med?.DrugChartId, AdminDate: this.day(), ScheduledTime: d.time, Status: d.status,
        AdministeredAt: `${this.day()}T${d.givenAt}:00`, Dose: d.status === 'Given' ? d.dose.trim() : '',
        InstructedBy: d.instructedBy.trim(), GivenBy: by, Notes: d.notes.trim(),
      });
      msg = d.status === 'Given' ? `${d.med?.DrugName} given` : `${d.med?.DrugName} marked ${d.status.toLowerCase()}`;
    } else if (d.kind === 'continue') {
      ok = await this.send('1.2', { DrugChartId: d.med?.DrugChartId, InstructedBy: d.instructedBy.trim(), Notes: d.notes.trim(), By: by });
      msg = `${d.med?.DrugName} continued`;
    } else if (d.kind === 'stop') {
      ok = await this.send('1.3', { DrugChartId: d.med?.DrugChartId, InstructedBy: d.instructedBy.trim(), StopReason: d.reason.trim(), By: by });
      msg = `${d.med?.DrugName} stopped`;
    } else {
      ok = await this.send('1.4', {
        DrugName: d.drug.trim(), Dose: d.dose.trim(), Route: d.route, Frequency: d.frequency, Times: d.times.trim(),
        StartDate: d.startDate, Instructions: d.instructions.trim(), IsPRN: d.prn || d.frequency === 'PRN',
        PrescribedBy: d.instructedBy.trim(), By: by,
      });
      msg = `${d.drug.trim()} added`;
    }
    if (!ok) return;
    this.dialog.set(null);
    this.flash(msg);
    this.changed.emit();
    await this.load();
  }

  // ---------- view helpers ----------
  stoppedOn(m: ChartMed, day: string): boolean {
    const s = parseDate(m.StoppedAt);
    return !!s && dayKey(s) === day;
  }
  slotAt(r: Row, time: string): Slot | undefined { return r.slots.find(s => s.time === time); }
  canGivePrn(r: Row): boolean { return r.prn && !this.isFuture() && activeAt(r.med, this.now()); }

  /** "08:00" → "8 AM", "14:30" → "2:30 PM". */
  clock(t: string): string {
    const [h, m] = t.split(':').map(Number);
    const ap = h < 12 ? 'AM' : 'PM', hh = h % 12 || 12;
    return m ? `${hh}:${String(m).padStart(2, '0')} ${ap}` : `${hh} ${ap}`;
  }
  timeOf(iso: string | null | undefined): string {
    const d = parseDate(iso);
    return d ? this.clock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`) : '';
  }
  stateLabel(s: SlotState): string {
    return ({ given: 'Given', held: 'Held', refused: 'Refused', due: 'Due', overdue: 'Overdue', missed: 'Not given', upcoming: 'Scheduled', stopped: 'Stopped', off: '' } as const)[s];
  }
  slotTip(r: Row, s: Slot): string {
    const a = s.admin;
    if (a) return `${a.Status} ${this.timeOf(a.AdministeredAt)}${a.Dose ? ' · ' + a.Dose : ''} · by ${a.GivenBy || '—'} · instructed by ${a.InstructedBy || '—'}${a.Notes ? ' · ' + a.Notes : ''}`;
    if (s.state === 'stopped') return `Stopped${r.med.StoppedBy ? ' by ' + r.med.StoppedBy : ''}`;
    if (this.isFuture()) return 'Scheduled';
    return `${this.stateLabel(s.state)} — click to record`;
  }

  private flash(m: string) { this.toast.set(m); setTimeout(() => { if (this.toast() === m) this.toast.set(''); }, 3000); }

  // ---------- row mapping (column names as returned by the procedure) ----------
  private medFrom(x: any): ChartMed {
    return {
      DrugChartId: Number(x.DrugChartId ?? x.ID ?? 0), DrugName: String(x.DrugName ?? ''), Dose: String(x.Dose ?? ''),
      Route: String(x.Route ?? ''), Frequency: String(x.Frequency ?? ''), Times: String(x.Times ?? ''),
      StartDate: String(x.StartDate ?? ''), Instructions: String(x.Instructions ?? ''), IsPRN: !!x.IsPRN && x.IsPRN != 0,
      PrescribedBy: String(x.PrescribedBy ?? ''), Status: x.Status === 'Stopped' ? 'Stopped' : 'Active',
      StoppedAt: x.StoppedAt ?? null, StoppedBy: x.StoppedBy ?? null, StopReason: x.StopReason ?? null,
      LastContinuedAt: x.LastContinuedAt ?? null, LastContinuedBy: x.LastContinuedBy ?? null,
    };
  }
  private adminFrom(x: any): ChartAdmin {
    const t = String(x.ScheduledTime ?? '').slice(0, 5);
    return {
      AdminId: Number(x.AdminId ?? 0), DrugChartId: Number(x.DrugChartId ?? 0), ScheduledTime: t,
      Status: (['Given', 'Held', 'Refused'].includes(x.Status) ? x.Status : 'Given') as AdminStatus,
      AdministeredAt: String(x.AdministeredAt ?? ''), Dose: String(x.Dose ?? ''), GivenBy: String(x.GivenBy ?? ''),
      InstructedBy: String(x.InstructedBy ?? ''), Notes: String(x.Notes ?? ''),
    };
  }
}
