import { Component, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NewEncounterMenu, EncounterOption } from '../new-encounter-menu/new-encounter-menu';
import { EncounterListComponent, encInfo, toLocal } from '../encounter-list/encounter-list.component';
import { FollowupVisit } from '../followup-visit/followup-visit';
import { TriageComponent } from '../triage/triage';
import { NurseNoteComponent } from '../nurse-note/nurse-note';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { WardRoundComponent } from '../ward-round/ward-round.component';
import { ProgressNoteComponent } from '../progress-note/progress-note.component';
import { DischargeSummaryComponent } from '../discharge-summary/discharge-summary.component';
import { ClinicConsultationComponent } from '../clinic-consultation/clinic-consultation.component';
import { IntakeAssessmentComponent } from '../intake-assessment/intake-assessment.component';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'app-encounter',
  standalone: true,
  imports: [
    DatePipe, GhoIcon, NewEncounterMenu, EncounterListComponent, FollowupVisit, WardRoundComponent,
    DischargeSummaryComponent, ProgressNoteComponent, TriageComponent, NurseNoteComponent,
    ClinicConsultationComponent, IntakeAssessmentComponent
  ],
  templateUrl: './encounter.component.html',
  styleUrl: './encounter.component.scss',
})
export class EncounterComponent {
  private srv = inject(GHOService);
  tv: tags;
  info = signal<any>({});

  constructor() {
    effect(() => {
      this.patientId();
      untracked(() => { this.listChoice.set(null); this.load(); });     // new patient → list back to automatic
    });
  }

  /** Old name kept for existing bindings: a save refreshes the list like refresh(). */
  onwardsaved(k: any) { this.refresh(k); }

  readonly patientId = input<string>('0');
  readonly ipId = input<string>('0');

  readonly encounterId = model<string>('0');
  readonly selectedType = model<string>('');

  readonly message = signal('');
  readonly newEncounter = output<EncounterOption>();
  readonly selected = output<any>();

  /** Open encounter row (raw), null = nothing open. */
  readonly selectedRow = signal<any>(null);
  readonly isNew = signal(false);
  readonly toLocal = toLocal;

  /** Header info for the open encounter. */
  readonly current = computed(() => (this.selectedRow() ? encInfo(this.selectedRow()) : null));
  /** Nurse / intake assessment → assessment form, else consultation. */
  readonly isAssessment = computed(() => {
    const r = this.selectedRow(), t = `${this.current()?.type ?? ''} ${r?.type ?? ''}`.toLowerCase();
    return t.includes('intake') || t.includes('assessment');
  });

  initials(name?: string) {
    return (name ?? '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  }

  /** 'male' | 'female' | '' from an age/sex text like '34 Y / F' or '34 M'. */
  sexOf(ageGender?: string): string {
    const s = ` ${String(ageGender ?? '').toUpperCase()} `;
    if (s.includes('FEMALE') || / F[ /,)]/.test(s) || /\dF\b/.test(s)) return 'female';
    if (s.includes('MALE') || / M[ /,)]/.test(s) || /\dM\b/.test(s)) return 'male';
    return '';
  }

  load() {
    if (!this.patientId() || this.patientId() === '0') { return; }
    const tv: tags[] = [{ T: 'dk1', V: String(this.patientId()) }, { T: 'c10', V: '1' }];
    this.srv.getdata('encounter', tv).subscribe({
      next: r => {
        if (r.Status != 1) { this.message.set(r.Info || 'Unable to load encounters.'); return; }
        this.info.set(r.Data[0][0] ?? {});
      },
      error: () => { this.message.set('Unable to load encounters.'); },
    });
  }

  private list = viewChild<EncounterListComponent>('encList');

  /**
   * A new encounter got its id (form save or scribe run created it) → refresh the list
   * so the new encounter shows (and the list / Encounters button appear for a first encounter).
   */
  private readonly watchNewId = effect(() => {
    const id = this.encounterId();
    untracked(() => {
      if (this.isNew() && id && id !== '0') this.refresh(id);
    });
  });

  // ---------- encounter list: show / hide ----------
  /** null = automatic (shown when the patient has encounters); true / false = chosen with the toggle button. */
  readonly listChoice = signal<boolean | null>(null);

  /** Number of encounters in <app-encounter-list> (its encs signal); null until the list exists. */
  encCount(): number | null {
    const l = this.list();
    return l ? l.encs().length : null;
  }

  /** Does the patient have encounters? No rows (or list not ready) → no list, no Encounters button. */
  hasEncounters(): boolean {
    return (this.encCount() ?? 0) > 0;
  }

  /** List visible? Never when there are no encounters; otherwise your toggle choice, or shown by default. */
  listVisible(): boolean {
    if (!this.hasEncounters()) return false;          // empty list: no list, no button
    const choice = this.listChoice();
    return choice !== null ? choice : true;
  }

  toggleList() { this.listChoice.set(!this.listVisible()); }

  private isNarrow() { return typeof window !== 'undefined' && window.matchMedia('(max-width: 800px)').matches; }

  onNew(o: EncounterOption) {
    this.selectedType.set(o.key);
    this.encounterId.set('0');
    this.isNew.set(true);
    this.selectedRow.set({ id: '0', c: o.label, type: o.key, createdtime: new Date().toISOString() });
    this.newEncounter.emit(o);
    if (this.isNarrow()) this.listChoice.set(false);
  }

  onSelect(row: any) {
    this.isNew.set(false);
    this.selectedType.set(row?.type ?? '');
    this.selectedRow.set({ ...row });              // new object → form reloads even when clicked again
    this.selected.emit(row);
    if (this.isNarrow()) this.listChoice.set(false);   // phones: give the form the whole screen
  }

  /** After a save or a scribe run: keep the saved id, refresh the list. */
  refresh(e?: any) {
    const id = typeof e === 'string' ? e : e?.encounterId ?? e?.sessionId ?? e?.id;
    if (id && id !== '0') {
      this.encounterId.set(String(id));
      this.selectedRow.update(r => (r ? { ...r, id: String(id) } : r));
    }
    if (this.encounterId() !== '0') this.isNew.set(false);
    this.list()?.load();
  }
}
