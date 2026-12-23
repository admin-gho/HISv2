import { Component, input, output, signal, computed, inject, ChangeDetectorRef, effect, linkedSignal, untracked, model, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import assessment from './nurse-assessment.json';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { catchError } from 'rxjs';
import { REASON_GROUPS, REASON_QUICK } from './reasons';
import { NurseAssessmentView } from './view/nurse-assessment-view.component';
import { VitalsMenu } from '../vitals-menu/vitals-menu';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';
import { GhoSuggest } from '../../../core/controls/ui/suggest';
@Component({
  selector: 'app-nurse-assessment',
  standalone: true,
  imports: [FormsModule, GhoIcon, VitalsMenu, NurseAssessmentView, GhoSuggest],
  templateUrl: './nurse-assessment.component.html',
  styleUrl: './nurse-assessment.component.scss'
})
export class NurseAssessmentComponent {
  selected = input<any>({ id: '0' });
  encounterId = linkedSignal(() => String(this.selected()?.id ?? this.selected()?.EncounterID ?? '0'));
  encounterIdIn = input<string>('0', { alias: 'encounterId' });
  constructor(
    private cdr: ChangeDetectorRef,
  ) {
    effect(() => {
      const id = this.encounterId();
      if (id) this.loadData();
    });

    effect(() => {
      const pid = this.patientId();
      if (pid) untracked(() => this.loadEncounters());
    });

  }
  private http = inject(HttpClient);


  patientId = input<string>('0');
  context = model<string>('');
  contextlabel = model<string>('');
  PatientName = input<string>('');
  saved = output<any>();
  message = signal('');
  data = signal<any>(structuredClone(assessment));
  encs = signal<any[]>([]);

  visitTypes = ['New Consultation', 'Follow-up', 'Routine Checkup', 'Emergency', 'Procedure', 'Medication Review'];
  priorities = ['Routine', 'Urgent', 'Emergency'];
  appearances = ['Not Assessed', 'Alert', 'Weak', 'Distressed', 'Drowsy', 'Confused'];
  mobilityOptions = ['Not Assessed', 'Independent', 'Requires Assistance', 'Wheelchair', 'Bedridden'];
  private srv = inject(GHOService);
  tv: tags[] = [];

  // ---------- reasons for visit ----------
  reasonQuick = REASON_QUICK;
  readonly reasonSearch = signal('');
  /** Reason groups filtered by the search text. */
  readonly filteredReasons = computed(() => {
    const q = this.reasonSearch().toLowerCase();
    return REASON_GROUPS
      .map(g => ({ group: g.group, items: g.items.filter(i => i.toLowerCase().includes(q)) }))
      .filter(g => g.items.length);
  });

  setvitalid(event: any) {
    this.data.update(d => ({ ...d, VitalID: event }));
  }
  startEncounter(option: { key: string; label: string; icon: string }) {
    this.encounterId.set("0");
    this.context.set(option.label);
    this.contextlabel.set(option.label);
    //this.data.update(d => ({ ...d, EncounterType: option.label }));
  }
  // ---------- data loading and saving ----------
  /** Reason for Visit split into its comma-separated parts. */
  private reasonParts(): string[] {
    return (this.data().ReasonForVisit ?? '').split(',').map((s: string) => s.trim()).filter((s: string) => s);
  }
  /** True when this reason is already in Reason for Visit (chip shows as selected). */
  hasReason(text: string): boolean {
    return this.reasonParts().some(p => p.toLowerCase() === text.toLowerCase());
  }

  /** Adds a reason to Reason for Visit: "Fever, Cough". Skips duplicates. */
  addReason(text: string) {
    if (!this.hasReason(text)) {
      this.updateField('ReasonForVisit', [...this.reasonParts(), text].join(', '));
    }
    this.reasonSearch.set('');
  }

  /** Removes one reason; everything else in the box stays. */
  removeReason(text: string) {
    const rest = this.reasonParts().filter(p => p.toLowerCase() !== text.toLowerCase());
    this.updateField('ReasonForVisit', rest.join(', '));
  }

  /** Chip click: add if missing, remove if already there. */
  toggleReason(text: string) {
    this.hasReason(text) ? this.removeReason(text) : this.addReason(text);
  }
  text(value: any): string {
    const t = (value ?? '').toString().trim();
    return t && t !== 'Not Assessed' ? t : '';
  }

  getVital(key: string): number | null {
    return this.data().Vitals.find((v: any) => v.Key === key)?.Value ?? null;
  }
  updateVital(key: string, value: number | null) {
    this.data.update(d => ({ ...d, Vitals: d.Vitals.map((v: any) => v.Key === key ? { ...v, Value: value } : v) }));
  }
  updateField(key: string, value: any) { this.data.update(d => ({ ...d, [key]: value })); }
  bmi = computed(() => {
    const h = this.getVital('Height'), w = this.getVital('Weight');
    return h && w && h > 0 && w > 0 && Number.isFinite(h) && Number.isFinite(w) ? Number((w / (h / 100) ** 2).toFixed(1)) : null;
  });
  bsa = computed(() => {
    const h = this.getVital('Height'), w = this.getVital('Weight');
    return h && w && h > 0 && w > 0 && Number.isFinite(h) && Number.isFinite(w) ? Number(Math.sqrt(h * w / 3600).toFixed(2)) : null;
  });

  loadData() {
    if (this.encounterId() === '0') {
      this.data.set(structuredClone(assessment)); return;
    }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.patientId().toString() });
    this.tv.push({ T: 'dk2', V: this.encounterId().toString() });
    this.tv.push({ T: 'c10', V: "1.2" });
    this.srv
      .getdata('encounter', this.tv)
      .pipe(
        catchError((err) => {

          this.data.set(structuredClone(assessment));
          throw err;
        }),
      )
      .subscribe({
        next: r => {
          if (r.Status != 1) {
            this.message.set(r.Info || 'Unable to load assessment.');
            this.data.set(structuredClone(assessment));
            return;
          }
          const v = r.Data?.[0]?.[0]["v"] ?? {};
          const row = r.Data?.[0]?.[0]["e"] ?? {};
          let d: any;
          try {
            d = this.srv.toJson(row) ?? structuredClone(assessment);
          } catch {
            d = structuredClone(assessment);   // bad JSON in the column
          }
          this.data.set(d);
          this.data.update(d => ({ ...d, Vitals: this.srv.toJson(v) }));
          this.message.set('');
        },
        error: () => this.data.set(structuredClone(assessment)),
      });
  }



  loadEncounters() {
    if (this.patientId() === '0') { return; }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.patientId().toString() });
    this.tv.push({ T: 'c10', V: "1.3" });
    this.srv
      .getdata('encounter', this.tv)
      .pipe(
        catchError((err) => {
          this.message.set('Unable to load encounters.');
          throw err;
        }),
      )
      .subscribe((r) => {
        if (r.Status == 1) {
          this.encs.set(r.Data?.[0] ?? []);
          this.cdr.detectChanges();
        } else {
          this.message.set('Unable to load encounters.')
        }
      });
  }

  private vitalsMenu = viewChild(VitalsMenu);

  /** Complete (sign off): visible vitals (gs-vitals-menu) → Vitals[], then save. */
  async signOff() {
    if (!this.data().ReasonForVisit?.trim()) { this.message.set('Please enter the reason for visit.'); return; }
    const v = await this.vitalsMenu()?.snapshot().catch(() => null);
    this.data.update(d => ({ ...d, Vitals: v?.Vitals ?? [], VitalsAt: v?.RecordedAt ?? null }));
    this.save('Signed off');
  }

  save(status: string) {
    this.message.set('');
    if (status === 'Signed off' && !this.data().ReasonForVisit?.trim()) {
      this.message.set('Please enter the reason for visit.'); return;
    }

    this.data.update(d => ({ ...d, Status: status }));
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.patientId().toString() });
    this.tv.push({ T: 'dk2', V: this.encounterId().toString() });
    this.tv.push({ T: 'c1', V: JSON.stringify(this.data()) });
    this.tv.push({ T: 'c2', V: this.context() });
    this.tv.push({ T: 'c9', V: status });
    this.tv.push({ T: 'c8', V: this.data().VitalID ?? '0' });
    this.tv.push({ T: 'c10', V: '1.1' });

    this.srv
      .getdata('encounter', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Consultation',
            'e',
            err?.message ?? 'Save failed. Please try again.',
          );
          throw err;
        }),
      )
      .subscribe((r) => {
        if (r.Status == 1) {
          ghoToast("Assessment " + ' saved successfully.  ' + r.Info, 'success', 3000);
          //this.encounterId.set(r.Data?.[0]?.[0]?.[0]["id"] ?? this.encounterId());
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Consultation', 'w', r.Info);
        }
      });
    //this.saved.emit({ ...this.data(), Status: status, BMI: this.bmi(), BSA: this.bsa() });
  }
  clear() {
    this.data.update(d => ({
      ...d, ReasonForVisit: '', ChiefComplaint: '', AssociatedSymptoms: '',
      NursingObservations: '', AdditionalIssues: '', GeneralAppearance: 'Not Assessed', Mobility: 'Not Assessed',
      Priority: 'Routine', Status: 'Draft', Vitals: d.Vitals.map((v: any) => ({ ...v, Value: null }))
    }));
    this.message.set('');
  }
}
