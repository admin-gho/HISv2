import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { REASON_GROUPS } from '../intake-assessment/reasons';
import {
  FieldSource, TRIAGE_FIELDS, TRIAGE_GROUPS, TriageNote, TriageField, TriageKey, TriageText,
  CodeRow, SEVERITY, TRIAGE_QUICK, blankTriage, formatCodes, mapScribeDocument, parseCodes,
} from './triage.model';
import { ScribeMenu } from '../scribe-menu/scribe-menu';
import { NoteVitals, VitalsMenu } from '../vitals-menu/vitals-menu';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { firstValueFrom } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSuggest } from '../../../core/controls/ui/suggest';
import { GhoModal } from '../../../core/controls/ui/modal';

type Sources = Partial<Record<TriageKey, FieldSource>>;

@Component({
  selector: 'app-triage',
  standalone: true,
  imports: [DatePipe, GhoIcon, ScribeMenu, VitalsMenu, GhoSuggest, GhoModal],
  templateUrl: './triage.html',
  styleUrl: './triage.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'cancelSignOff()',
    '(document:keydown.control.s)': 'onSaveKey($event)',
    '(document:keydown.meta.s)': 'onSaveKey($event)',
  },
})
/**
 * Triage with scribe + vitals. Same header / footer as the ward round.
 *   <app-triage [(encounterId)]="encounterId" [patientId]="mrn" [done]="c.done"
 *                      [patientName]="p.Name" ageSex="24 M" doctorName="Nair" />
 */
export class TriageComponent {
  // ---------- from encounter component ----------
  encounterId = model('');                 // Encounters.EncounterIDAlt, two-way with gs-scribe-menu / parent
  patientId = input.required<string>();    // MRN
  done = input(false);                     // encounter completed -> read-only
  patientName = input('');
  ageSex = input('');
  doctorName = input('');
  saved = output<TriageNote>();
  private srv = inject(GHOService);
  readonly TriageMode = 'Triage';   // scribe mode is always Triage
  readonly groups = TRIAGE_GROUPS;

  // ---------- state ----------
  data = signal<TriageNote>(blankTriage());
  sources = signal<Sources>({});
  /** Scribe text per field, shown in colour as part of each field title (read-only). */
  scribe = signal<Partial<TriageText>>({});
  busy = signal(false);
  error = signal('');
  message = signal('');
  transcript = signal('');
  lastSaved = signal<Date | null>(null);
  isScribe = signal(false);                                   // s = 'Scribe' → scribe menu shows Listen
  signOff = signal<{ by: string; at: string | null } | null>(null);
  private savedSnapshot = signal(JSON.stringify(blankTriage()));
  private msgTimer?: ReturnType<typeof setTimeout>;

  /** Read-only when the encounter is completed or the triage is signed off. */
  locked = computed(() => this.done() || !!this.signOff());
  dirty = computed(() => JSON.stringify(this.data()) !== this.savedSnapshot());
  scribeCount = computed(() => Object.values(this.scribe()).filter(v => !!v?.trim()).length);
  initials = computed(() => (this.patientName() || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());

  /** filled / total per section. */
  progress = computed(() => {
    const d = this.data();
    const out: Record<string, { filled: number; total: number }> = {};
    for (const g of TRIAGE_GROUPS) {
      const fs = this.fieldsOf(g.name);
      out[g.name] = { filled: fs.filter(f => d[f.key].trim()).length, total: fs.length };
    }
    return out;
  });
  totalFilled = computed(() => Object.values(this.progress()).reduce((n, p) => n + p.filled, 0));

  status = computed(() => {
    if (this.signOff()) return { text: 'Signed off', cls: 'done', icon: 'verified' };
    if (this.done()) return { text: 'Completed', cls: 'done', icon: 'lock' };
    if (this.busy()) return { text: 'Working…', cls: 'busy', icon: 'sync' };
    if (this.dirty()) return { text: 'Unsaved changes', cls: 'dirty', icon: 'edit_note' };
    if (this.lastSaved()) return { text: 'Saved', cls: 'saved', icon: 'cloud_done' };
    return { text: 'Draft', cls: 'draft', icon: 'description' };
  });

  constructor() {
    // load the saved note whenever the encounter changes (incl. encounter created by scribe menu)
    effect(() => {
      const id = this.encounterId();
      if (id) untracked(() => this.load(id));
    });
  }

  /**
   * Loads the encounter (c10 1.6): userdataJson, s ('Scribe' | Source), IsSignedOff, SignedOffAt, SignedOffBy.
   * Saved note → fields; s = 'Scribe' → scribe text shown in the field titles.
   */
  private async load(id: string) {
    this.reset();
    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: this.patientId() });
    tv.push({ T: 'dk2', V: id });
    tv.push({ T: 'c10', V: '1.6' });

    let saved: any = null;
    try {
      const r = await firstValueFrom(this.srv.getdata('encounter', tv));
      if (id !== this.encounterId()) return;               // user moved to another encounter

      const row = r?.Status == 1 ? r.Data?.[0]?.[0] : null;
      this.isScribe.set(row?.s === 'Scribe');
      const signed = this.isDone(row);
      this.signOff.set(signed ? { by: row?.SignedOffBy ?? '', at: row?.SignedOffAt ?? null } : null);
      saved = this.parse(row?.userdataJson);                // { Data, Sources } or the data itself
    } catch { /* not found → new note */ }

    if (saved) {
      const d: TriageNote = { ...blankTriage(), ...mapScribeDocument(saved.Data ?? saved), VitalID: saved.VitalID ?? saved.Data?.VitalID ?? null,
        Vitals: saved.Data?.Vitals ?? saved.Vitals ?? [], VitalsAt: saved.Data?.VitalsAt ?? saved.VitalsAt ?? null };
      this.data.set(d);
      this.sources.set(saved.Sources ?? {});
      this.savedSnapshot.set(JSON.stringify(d));
    }
    if (this.isScribe()) await this.loadScribe(true);        // scribe notes for the titles
  }

  /** Clears everything from the previous encounter. */
  private reset() {
    const blank = blankTriage();
    this.data.set(blank);
    this.sources.set({});
    this.scribe.set({});
    this.savedSnapshot.set(JSON.stringify(blank));
    this.transcript.set('');
    this.lastSaved.set(null);
    this.isScribe.set(false);
    this.signOff.set(null);
    this.error.set('');
  }

  /** JSON column → object (accepts string or already-parsed object). */
  private parse(v: unknown): any {
    if (!v) return null;
    if (typeof v === 'object') return v;
    try { return JSON.parse(String(v)); } catch { return null; }
  }

  fieldsOf(group: string): TriageField[] { return TRIAGE_FIELDS.filter(f => f.group === group); }

  // ---------- manual entry ----------
  setField(key: TriageKey, value: string) {
    if (this.locked()) return;
    this.data.update(d => ({ ...d, [key]: value }));
    this.sources.update(s => {
      const next = { ...s };
      if (value.trim()) next[key] = 'manual'; else delete next[key];
      return next;
    });
  }

  /** Quick pick: toggles the value for choices; for text fields sets it (or appends to existing text). */
  pick(f: TriageField, value: string) {
    const cur = this.data()[f.key].trim();
    if (f.type === 'choice') return this.setField(f.key, cur === value ? '' : value);
    if (!cur || f.single) return this.setField(f.key, value);   // single answers replace the text
    const sep = f.type === 'area' ? '\n' : ', ';                // areas: one per line
    const items = cur.split(/,\s*|\n/).map(x => x.trim()).filter(Boolean);
    if (items.includes(value)) {                                  // picked again → remove it
      this.setField(f.key, items.filter(x => x !== value).join(sep));
    } else {
      this.setField(f.key, cur + sep + value);
    }
  }

  // ---------- chief complaint: text + search + common complaint chips ----------
  readonly complaintQuick = TRIAGE_QUICK;
  readonly complaintSearch = signal('');

  /** Complaint groups matching the search text (shared list with the intake assessment). */
  readonly filteredComplaints = computed(() => {
    const q = this.complaintSearch().trim().toLowerCase();
    return REASON_GROUPS
      .map(g => ({ group: g.group, items: g.items.filter(i => i.toLowerCase().includes(q)) }))
      .filter(g => g.items.length);
  });

  /** "Chest pain, Dizziness" → ['Chest pain', 'Dizziness'] */
  readonly complaints = computed(() => this.data().chiefComplaint.split(',').map(x => x.trim()).filter(Boolean));

  /** Picked complaints that are not in the chip list (shown as removable chips). */
  readonly otherComplaints = computed(() =>
    this.complaints().filter(c => !TRIAGE_QUICK.some(q => q.toLowerCase() === c.toLowerCase())));

  hasComplaint(text: string) { return this.complaints().some(c => c.toLowerCase() === text.toLowerCase()); }

  addComplaint(text: string) {
    if (text && !this.hasComplaint(text)) this.setField('chiefComplaint', [...this.complaints(), text].join(', '));
    this.complaintSearch.set('');
  }

  removeComplaint(text: string) {
    this.setField('chiefComplaint', this.complaints().filter(c => c.toLowerCase() !== text.toLowerCase()).join(', '));
  }

  toggleComplaint(text: string) {
    if (this.hasComplaint(text)) this.removeComplaint(text);
    else this.addComplaint(text);
  }

  /** Severity colour of a button (ESI / Send to); null = normal button. */
  severity(option: string): string | null {
    return SEVERITY[option] ?? null;
  }

  /** Is this quick pick already in the text? (comma or new-line separated) */
  isPicked(text: string, value: string): boolean {
    return (text ?? '').split(/,\s*|\n/).map(x => x.trim()).includes(value);
  }

  clearField(key: TriageKey) { this.setField(key, ''); }

  // ---------- ICD-10 rows (code + description) ----------
  codeRows(key: TriageKey): CodeRow[] { return parseCodes(this.data()[key]); }

  setCode(key: TriageKey, i: number, prop: keyof CodeRow, value: string) {
    const rows = this.codeRows(key);
    rows[i] = { ...rows[i], [prop]: value.replace(/[\t\n]/g, ' ') };
    this.setField(key, formatCodes(rows));
  }

  addCodeRow(key: TriageKey) { this.setField(key, formatCodes([...this.codeRows(key), { code: '', description: '' }])); }

  removeCodeRow(key: TriageKey, i: number) { this.setField(key, formatCodes(this.codeRows(key).filter((_, j) => j !== i))); }

  // ---------- gs-vitals-menu (postsave) ----------
  setvitalid(id: string) {
    if (id && id !== '0') this.data.update(d => ({ ...d, VitalID: id }));
  }

  // ---------- gs-scribe-menu (encounterCreated) + (completed) ----------
  async refresh(e: unknown) {
    const id = typeof e === 'string' ? e
      : (e as { encounterId?: string; EncounterIDAlt?: string } | null)?.encounterId
      ?? (e as { EncounterIDAlt?: string } | null)?.EncounterIDAlt;

    if (id && id !== this.encounterId()) { this.encounterId.set(id); return; }   // created → effect() loads
    this.isScribe.set(true);                                                      // completed → it's a scribe encounter
    await this.loadScribe();
  }

  /** Reads the encounter's scribe row: saved note → fields, scribe document → field titles. */
  private async loadScribe(silent = false) {
    const id = this.encounterId();
    if (!id) return;
    if (!silent) { this.error.set(''); this.busy.set(true); }
    try {
      const { saved, scribe: doc } = await this.getEncounterScribe(this.patientId(), id);
      if (id !== this.encounterId()) return;

      // saved note → fields (only when nothing has been typed yet)
      if (saved && !this.dirty()) {
        const d: TriageNote = { ...blankTriage(), ...mapScribeDocument(saved.Data ?? saved), VitalID: saved.VitalID ?? saved.Data?.VitalID ?? null,
        Vitals: saved.Data?.Vitals ?? saved.Vitals ?? [], VitalsAt: saved.Data?.VitalsAt ?? saved.VitalsAt ?? null };
        this.data.set(d);
        this.sources.set(saved.Sources ?? {});
        this.savedSnapshot.set(JSON.stringify(d));
      }

      if (!doc) {
        if (!silent) this.notify('No scribe data found for this encounter yet');
        return;
      }
      const t = doc as { englishText?: string; originalText?: string; transcript?: string };
      const text = t.englishText || t.originalText || t.transcript;
      if (text) this.transcript.set(text);

      const n = this.applyScribe(mapScribeDocument(doc));
      if (!silent || n.filled) {
        this.notify(n.filled ? `Scribe notes added to ${n.filled} field title(s)` : 'Scribe found nothing to add');
      }
    } catch (err) {
      if (!silent) this.error.set('Could not load the scribe data: ' + this.msg(err));
    } finally {
      if (!silent) this.busy.set(false);
    }
  }

  /** Keeps the scribe text for the field titles; the fields themselves are not changed. */
  private applyScribe(values: Partial<TriageText>) {
    this.scribe.set(values);
    return { filled: Object.values(values).filter(v => !!v?.trim()).length, skipped: 0 };
  }

  // ---------- data ----------

  /** Encounter scribe row: userdataJson (saved note) + ScribeDataJson (scribe document). null when missing. */
  private async getEncounterScribe(patientId: string, encounterId: string): Promise<{ saved: any; scribe: Record<string, unknown> | null }> {
    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: patientId });
    tv.push({ T: 'dk2', V: encounterId });
    tv.push({ T: 'c1', V: 'scribe' });
    tv.push({ T: 'c10', V: '1.6' });
    const r = await firstValueFrom(this.srv.getdata('encounter', tv));
    if (r?.Status != 1) throw new Error(r?.Info || 'Unable to load scribe data');
    const row = r.Data?.[0]?.[0];
    return {
      saved: this.parse(row?.userdataJson),        // saved note (fields)
      scribe: this.parse(row?.ScribeDataJson),     // scribe document (EncounterSummary.StructuredJson)
    };
  }

  // ---------- save ----------
  onSaveKey(e: Event) {
    e.preventDefault();

    if (this.canSave()) this.save();
  }

  canSave() { return !this.locked() && !this.busy() && this.dirty(); }

  async save(signoff = false) {
    if (this.locked() || this.busy()) return;
    if (!this.totalFilled() && !this.data().VitalID) { this.error.set('Nothing to save yet — fill at least one section.'); return; }

    this.error.set('');
    this.busy.set(true);
    try {
      const data = this.data();
      const tv: tags[] = [];
      tv.push({ T: 'dk1', V: this.patientId() });
      tv.push({ T: 'dk2', V: this.encounterId() });
      tv.push({ T: 'c1', V: JSON.stringify(data) });
      tv.push({ T: 'c2', V: signoff ? 'signoff' : this.TriageMode });            // mode, as gs-scribe-menu sends when creating
      tv.push({ T: 'c10', V: '1.1' });
      const r = await firstValueFrom(this.srv.getdata('encounter', tv));
      if (r?.Status != 1) throw new Error(r?.Info || 'Unable to save the triage');

      const row = r.Data?.[0]?.[0];
      this.savedSnapshot.set(JSON.stringify(data));        // before the id change, so the reload keeps the fields
      this.lastSaved.set(new Date());
      const newId = String(row?.EncounterIDAlt ?? row?.Id ?? '');
      if (newId && newId !== this.encounterId()) this.encounterId.set(newId);
      this.notify(signoff ? 'Signed off' : 'Triage saved');
      if (signoff) await this.afterSignOff(row);
      this.saved.emit(data);
    } catch (e) {
      this.error.set('Save failed: ' + this.msg(e));
    } finally {
      this.busy.set(false);
    }
  }

  async copyTranscript() {
    try { await navigator.clipboard.writeText(this.transcript()); this.notify('Transcript copied'); } catch { /* ignore */ }
  }


  // ---------- sign off ----------
  /** Sign off: same as save() with c2 = 'signoff'. */
  canSignOff() { return !this.locked() && !this.busy() && (this.totalFilled() > 0 || !!this.data().VitalID); }

  readonly noteName = 'triage';
  private vitalsMenu = viewChild(VitalsMenu);
  /** Sign off dialog: open, loading the vitals, and the vitals that will be saved. */
  confirmOpen = signal(false);
  signLoading = signal(false);
  signVitals = signal<NoteVitals | null>(null);
  /** Vitals saved with the note at sign off. */
  savedVitals = computed(() => this.data().Vitals ?? []);

  /** Opens the sign off dialog and reads the visible vitals from gs-vitals-menu. */
  async signoff() {
    if (!this.canSignOff()) return;
    this.signVitals.set(null);
    this.confirmOpen.set(true);
    this.signLoading.set(true);
    try { this.signVitals.set((await this.vitalsMenu()?.snapshot()) ?? null); }
    catch { this.signVitals.set(null); }
    finally { this.signLoading.set(false); }
  }

  cancelSignOff() { if (!this.busy()) this.confirmOpen.set(false); }

  /** Vitals → model (Vitals[], VitalsAt), then save with c2 = 'signoff'. */
  async confirmSignOff() {
    if (this.signLoading()) return;
    const v = this.signVitals();
    this.data.update(d => ({ ...d, Vitals: v?.Vitals ?? [], VitalsAt: v?.RecordedAt ?? null }));
    this.confirmOpen.set(false);
    await this.save(true);
  }

  /** Row is signed off when IsSignedOff is set or its status is 'done'. */
  private isDone(row: any): boolean {
    const st = String(row?.status ?? row?.Status ?? row?.EncStatus ?? '').trim().toLowerCase();
    return row?.IsSignedOff === true || row?.IsSignedOff == 1 || st === 'done';
  }

  /** After sign off: lock when the returned row says done, otherwise re-read the encounter. */
  private async afterSignOff(row: any) {
    if (this.isDone(row)) {
      this.signOff.set({ by: row?.SignedOffBy ?? '', at: row?.SignedOffAt ?? new Date().toISOString() });
      return;
    }
    const id = this.encounterId();
    if (id) await this.load(id);
  }

  // ---------- read-only view (signed off / completed) ----------
  /** Filled fields only, per section. */
  readView = computed(() => {
    const d = this.data() as unknown as Record<string, unknown>;
    return this.groups
      .map(g => ({ name: g.name, icon: g.icon, fields: this.fieldsOf(g.name).filter(f => String(d[f.key] ?? '').trim()) }))
      .filter(g => g.fields.length);
  });

  /** True when a field label just repeats its section title (Assessment / Assessment). */
  sameAsTitle(label: string, title: string): boolean {
    const n = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
    return n(label) === n(title);
  }

  val(key: string): string { return String((this.data() as unknown as Record<string, unknown>)[key] ?? '').trim(); }

  /** Non-empty lines, without leading bullets. */
  lines(v: string): string[] { return v.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean); }

  /** Comma / semicolon list → chips. */
  items(v: string): string[] { return v.split(/\s*[,;\n]\s*/).map(x => x.trim()).filter(Boolean); }

  isWide(f: TriageField, v: string): boolean { return f.type === 'area' || v.length > 60 || v.includes('\n') || f.type === 'codes'; }

  private notify(text: string) {
    this.message.set(text);
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.message.set(''), 5000);
  }

  private msg(e: unknown) {
    const x = e as { error?: { detail?: string }; message?: string };
    return x?.error?.detail || x?.message || 'unknown error';
  }
}
