import { Component, ViewEncapsulation, input, model, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoMenu } from '../../../core/controls/ui/menu';

/** One tile in the menu. */
export interface EncounterOption {
  key: string;      // sent to the parent, e.g. 'consultation'
  label: string;
  icon: string;     // Material icon name
  hint?: string;    // one short line under the label
}

export interface EncounterGroup {
  title: string;
  icon?: string;
  /** accent colour of the group's tiles */
  color?: string;
  items: EncounterOption[];
}

/** Default menu, grouped by where the work happens. Pass [groups] to change it. */
export const ENCOUNTER_GROUPS: EncounterGroup[] = [
  { title: 'Outpatient visit', icon: 'stethoscope', color: '#0b6e99', items: [
    { key: 'consultation', label: 'Doctor consultation', icon: 'stethoscope', hint: 'History, exam, plan' },
    { key: 'followup', label: 'Follow-up visit', icon: 'event_repeat', hint: 'Review since last visit' },
    { key: 'telehealth', label: 'Telehealth', icon: 'videocam', hint: 'Video or phone visit' },
  ] },
  { title: 'Nursing & assessment', icon: 'assignment_ind', color: '#0f766e', items: [
    { key: 'intake', label: 'Intake assessment', icon: 'assignment', hint: 'Reason for visit, vitals' },
    { key: 'triage', label: 'Triage', icon: 'emergency', hint: 'Priority and red flags' },
    { key: 'nurse', label: 'Nurse note', icon: 'clinical_notes', hint: 'Shift assessment, care given, handover' },
  ] },
  { title: 'Inpatient / ward', icon: 'bed', color: '#7c3aed', items: [
    { key: 'progress', label: 'Progress note', icon: 'trending_up', hint: 'Daily SOAP update' },
    { key: 'wardround', label: 'Ward round', icon: 'bed', hint: 'Round findings and orders' },
    { key: 'discharge', label: 'Discharge summary', icon: 'logout', hint: 'Course, meds, follow-up' },
  ] },
 /*  { title: 'Orders & results', icon: 'biotech', color: '#b45309', items: [
    { key: 'labreview', label: 'Lab review', icon: 'biotech', hint: 'Results and action' },
    { key: 'procedure', label: 'Procedure note', icon: 'healing', hint: 'Indication, steps, outcome' },
    { key: 'referral', label: 'Referral / consult', icon: 'forward_to_inbox', hint: 'Letter to a specialist' },
  ] },
  { title: 'Patient & voice', icon: 'graphic_eq', color: '#be185d', items: [
    { key: 'instructions', label: 'Patient instructions', icon: 'checklist', hint: 'Plain-language advice' },
    { key: 'ambient', label: 'Ambient clinical conversation', icon: 'graphic_eq', hint: 'Record the whole visit' },
    { key: 'voicenote', label: 'General voice note', icon: 'mic', hint: 'Quick dictation' },
  ] }, */
];

/**
 * "New encounter" button (grouped tile menu) with the encounter list under it.
 * <gs-new-encounter-menu [encs]="encs()" [(encounterId)]="encounterId"
 *     (picked)="startEncounter($event)" (review)="go('review', $event)" (regenerate)="go('regenerate', $event)" />
 */
@Component({
  selector: 'gs-new-encounter-menu',
  imports: [DatePipe, GhoIcon, GhoMenu],
  templateUrl: './new-encounter-menu.html',
  styleUrl: './new-encounter-menu.scss',
  // the menu panel is drawn outside this component (overlay), so its styles must not be scoped
  encapsulation: ViewEncapsulation.None,
  host: { '[class.nem-auto]': '!fullWidth()' },
})
export class NewEncounterMenu {
  readonly groups = input<EncounterGroup[]>(ENCOUNTER_GROUPS);
  readonly selected = input<string>('');            // key of the highlighted tile
  readonly label = input<string>('New encounter');

  /** Encounters to list under the button. */
  readonly encs = input<any[]>([]);
  /** false = only the button (e.g. in a page header). */
  readonly showList = input<boolean>(true);
  /** false = button only as wide as its text. */
  readonly fullWidth = input<boolean>(true);
  /** Selected encounter id; two-way with [(encounterId)]. */
  readonly encounterId = model<string>('0');

  /** Sends the chosen option to the parent. */
  readonly picked = output<EncounterOption>();
  /** Review / Regenerate clicked: sends the encounter id. */
  readonly review = output<any>();
  readonly regenerate = output<any>();

  /** Accent colour of a tile = its group's colour. */
  colorOf(g: EncounterGroup): string { return g.color ?? '#0b6e99'; }

  pick(o: EncounterOption) {
    this.picked.emit(o);
  }
}
