import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  CONSULTATION_FIELDS, CONSULTATION_GROUPS, Consultation, ConsultationField, ConsultationKey, ConsultationText, FieldSource,
  blankConsultation, mapScribeDocument, textOf, toScribeFormat,
} from './consultation.model';
import { ScribeMenu } from '../scribe-menu/scribe-menu';
import { VitalsMenu } from '../vitals-menu/vitals-menu';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { firstValueFrom } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';

type Sources = Partial<Record<ConsultationKey, FieldSource>>;

@Component({
  selector: 'clinic-consultation',
  standalone: true,
  imports: [DatePipe, GhoIcon, ScribeMenu, VitalsMenu],
  templateUrl: './clinic-consultation.html',
  styleUrl: './clinic-consultation.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.control.s)': 'onSaveKey($event)',
    '(document:keydown.meta.s)': 'onSaveKey($event)',
  },
})
/**
 * Clinic consultation with scribe + vitals. Same header / footer / behaviour as the ward round.
 *   <clinic-consultation [(encounterId)]="encounterIdAlt" [patientId]="mrn" signedBy="Dr. Rahul Nair"
 *                        patientName="…" ageSex="24 M" doctorName="Nair" [done]="c.done" />
 * Saved as scribe-format JSON (lists as arrays, codes as {code, description}) in Encounters.Encounter.
 */
export class ClinicConsultation {
  // ---------- from encounter component ----------
  encounterId = model('0');                // Encounters.EncounterIDAlt ('0' = new, created on first save)
  patientId = input.required<string>();    // MRN
  done = input(false);                     // encounter completed -> read-only
  patientName = input('');
  ageSex = input('');
  doctorName = input('');
  signedBy = input('');                    // saved as savedBy / sign-off name
  context = input('Consultation');         // Encounters.Context (c2)
  saved = output<Consultation>();
  private srv = inject(GHOService);
  readonly ClinicConsultation = 'ClinicConsultation';   // scribe mode (Profiles/ClinicConsultation.txt)
  readonly groups = CONSULTATION_GROUPS;

  // ---------- state ----------
  data = signal<Consultation>(blankConsultation());
  sources = signal<Sources>({});
  /** Scribe text per field, shown in colour as part of each field title (read-only). */
  scribe = signal<Partial<ConsultationText>>({});
  busy = signal(false);
  error = signal('');
  message = signal('');
  transcript = signal('');
  soap = signal('');
  /** Scribe document as received (for clinical warnings / missing information). */
  scribeDoc = signal<Record<string, unknown> | null>(null);
  lastSaved = signal<Date | null>(null);
  isScribe = signal(false);                                   // s = 'Scribe' → scribe menu shows Listen
  signOff = signal<{ by: string; at: string | null } | null>(null);
  private savedSnapshot = signal(JSON.stringify(blankConsultation()));
  private msgTimer?: ReturnType<typeof setTimeout>;

  /** Read-only when the encounter is completed or the note is signed off. */
  locked = computed(() => this.done() || !!this.signOff());
  dirty = computed(() => JSON.stringify(this.data()) !== this.savedSnapshot());
  scribeCount = computed(() => Object.values(this.scribe()).filter(v => !!v?.trim()).length);
  warnings = computed(() => this.lines(this.scribeDoc()?.['clinicalWarnings']));
  missingInfo = computed(() => this.lines(this.scribeDoc()?.['missingInformation']));
  initials = computed(() => (this.patientName() || '?').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());

  /** filled / total per section. */
  progress = computed(() => {
    const d = this.data();
    const out: Record<string, { filled: number; total: number }> = {};
    for (const g of CONSULTATION_GROUPS) {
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
      this.patientId();                                     // reload when the patient changes too
      untracked(() => { if (id && id !== '0') this.load(id); else this.reset(); });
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

      if (r?.Status != 1 && r?.Info) this.error.set(r.Info);
      const row = r?.Status == 1 ? r.Data?.[0]?.[0] : null;
      this.isScribe.set(row?.s === 'Scribe');
      saved = this.parse(row?.userdataJson);                // scribe-format JSON (or older { Data, Sources })
      const signed = row?.IsSignedOff === true || row?.IsSignedOff == 1 || /signed/i.test(saved?._consultation?.status ?? '');
      this.signOff.set(signed ? { by: row?.SignedOffBy ?? saved?._consultation?.savedBy ?? '', at: row?.SignedOffAt ?? null } : null);
      this.transcript.set(row?.EnglishText ?? '');
      this.soap.set(row?.soap ?? row?.SoapSummary ?? '');
    } catch { /* not found → new note */ }

    if (saved) this.fill(saved);
    if (this.isScribe()) await this.loadScribe(true);        // scribe notes for the titles
  }

  /** Saved note (any format) → fields. */
  private fill(saved: any) {
    const d: Consultation = { ...blankConsultation(), ...mapScribeDocument(saved.Data ?? saved), VitalID: saved.VitalID ?? saved.Data?.VitalID ?? null,
        Vitals: saved.Data?.Vitals ?? saved.Vitals ?? [], VitalsAt: saved.Data?.VitalsAt ?? saved.VitalsAt ?? null };
    this.data.set(d);
    this.sources.set(saved._consultation?.sources ?? saved.Sources ?? {});
    this.savedSnapshot.set(JSON.stringify(d));
  }

  /** Clears everything from the previous encounter. */
  private reset() {
    const blank = blankConsultation();
    this.data.set(blank);
    this.sources.set({});
    this.scribe.set({});
    this.savedSnapshot.set(JSON.stringify(blank));
    this.transcript.set('');
    this.soap.set('');
    this.scribeDoc.set(null);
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

  fieldsOf(group: string): ConsultationField[] { return CONSULTATION_FIELDS.filter(f => f.group === group); }

  // ---------- manual entry ----------
  setField(key: ConsultationKey, value: string) {
    if (this.locked()) return;
    this.data.update(d => ({ ...d, [key]: value }));
    this.sources.update(s => {
      const next = { ...s };
      if (value.trim()) next[key] = 'manual'; else delete next[key];
      return next;
    });
  }

  /** Quick pick: toggles the value for choices; for text fields sets it (or appends to existing text). */
  pick(f: ConsultationField, value: string) {
    const cur = this.data()[f.key].trim();
    if (f.type === 'choice') return this.setField(f.key, cur === value ? '' : value);
    if (!cur || f.key === 'followUp') return this.setField(f.key, value);
    if (!cur.split(/,\s*/).includes(value)) this.setField(f.key, `${cur}, ${value}`);
  }

  clearField(key: ConsultationKey) { this.setField(key, ''); }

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
      if (saved && !this.dirty()) this.fill(saved);

      if (!doc) {
        if (!silent) this.notify('No scribe data found for this encounter yet');
        return;
      }
      this.scribeDoc.set(doc);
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
  private applyScribe(values: Partial<ConsultationText>) {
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

  /** Sign off: chief complaint + assessment required; read-only afterwards. */
  async signOffNow() {
    if (this.locked() || this.busy()) return;
    if (!this.data().chiefComplaint.trim() || !this.data().assessment.trim()) {
      this.error.set('Chief complaint and assessment are required to sign off.'); return;
    }
    if (!confirm('Sign off this consultation? It cannot be changed afterwards.')) return;
    // visible vitals (gs-vitals-menu) → Vitals[] in the saved JSON
    const v = await this.vitalsMenu()?.snapshot().catch(() => null);
    this.data.update(d => ({ ...d, Vitals: v?.Vitals ?? [], VitalsAt: v?.RecordedAt ?? null }));
    await this.save(true);
  }

  private vitalsMenu = viewChild(VitalsMenu);

  async save(signOff = false) {
    if (this.locked() || this.busy()) return;
    if (!signOff && !this.totalFilled() && !this.data().VitalID) { this.error.set('Nothing to save yet — fill at least one section.'); return; }
    if (!this.patientId() || this.patientId() === '0') { this.error.set('Select a patient first.'); return; }

    const status = signOff ? 'Signed Off' : 'Draft';
    const data = this.data();
    const doc = {
      ...toScribeFormat(data),
      Vitals: data.Vitals ?? [],
      VitalsAt: data.VitalsAt ?? null,
      _consultation: { version: 3, status, source: this.isScribe() ? 'Scribe' : 'Manual', sources: this.sources(),
        savedAt: new Date().toISOString(), savedBy: this.signedBy() || null },
    };

    this.error.set('');
    this.busy.set(true);
    try {
      const tv: tags[] = [];
      tv.push({ T: 'dk1', V: this.patientId() });
      tv.push({ T: 'dk2', V: this.encounterId() || '0' });    // '0' = create a new encounter
      tv.push({ T: 'c1', V: JSON.stringify(doc) });
      tv.push({ T: 'c2', V: this.context() });
      tv.push({ T: 'c8', V: data.VitalID ?? '0' });
      tv.push({ T: 'c9', V: status });
      tv.push({ T: 'c10', V: '1.1' });
      const r = await firstValueFrom(this.srv.getdata('encounter', tv));
      if (r?.Status != 1) throw new Error(r?.Info || 'Unable to save the consultation');

      const row = r.Data?.[0]?.[0];
      this.savedSnapshot.set(JSON.stringify(data));        // before the id change, so the reload keeps the fields
      this.lastSaved.set(new Date());
      if (signOff) this.signOff.set({ by: this.signedBy(), at: new Date().toISOString() });
      const newId = String(row?.EncounterIDAlt ?? row?.Id ?? '');
      if (newId && newId !== this.encounterId()) this.encounterId.set(newId);
      this.notify(signOff ? 'Consultation signed off' : 'Consultation saved');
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

  private notify(text: string) {
    this.message.set(text);
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => this.message.set(''), 5000);
  }

  private lines(v: unknown): string[] { return textOf(v).split('\n').filter(Boolean); }

  /** SQL UTC time (no zone) → local Date. */
  toLocal(value: string | null | undefined): Date | null {
    if (!value) return null;
    const d = new Date(/([zZ]|[+-]\d{2}:?\d{2})$/.test(value) ? value : value.replace(' ', 'T') + 'Z');
    return isNaN(d.getTime()) ? null : d;
  }

  private msg(e: unknown) {
    const x = e as { error?: { detail?: string }; message?: string };
    return x?.error?.detail || x?.message || 'unknown error';
  }
}
