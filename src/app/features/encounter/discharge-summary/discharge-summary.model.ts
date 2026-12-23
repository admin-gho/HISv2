import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Discharge summary sections. Vitals at discharge are recorded in gs-vitals-menu. */
export interface DischargeSummaryText {
  admissionReason: string; admissionDiagnosis: string;
  hospitalCourse: string; procedures: string; keyResults: string;
  finalDiagnosis: string; secondaryDiagnoses: string;
  dischargeCondition: string; dischargedTo: string;
  dischargeMedications: string; medicationChanges: string;
  diet: string; activity: string; instructions: string; warningSigns: string;
  followUp: string; pendingResults: string;
}
export type DischargeSummaryKey = keyof DischargeSummaryText;

export interface DischargeSummary extends DischargeSummaryText {
  VitalID: string | null;   // vitals at discharge (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface DischargeSummaryField {
  key: DischargeSummaryKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice';
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // other keys the scribe document may use for this field
}

export interface DischargeSummaryGroup { name: string; icon: string; }

export const DISCHARGE_SUMMARY_GROUPS: DischargeSummaryGroup[] = [
  { name: 'Admission', icon: 'login' },
  { name: 'Hospital course', icon: 'timeline' },
  { name: 'Diagnosis', icon: 'assignment' },
  { name: 'Discharge', icon: 'logout' },
  { name: 'Medications', icon: 'medication' },
  { name: 'Instructions', icon: 'menu_book' },
  { name: 'Follow-up', icon: 'event' },
];

/** Keys match Profiles/DischargeSummarySchema.json in the Scribe API. */
export const DISCHARGE_SUMMARY_FIELDS: DischargeSummaryField[] = [
  { key: 'admissionReason', label: 'Reason for admission', group: 'Admission', type: 'area', placeholder: 'Presenting complaint and why the patient was admitted', aliases: ['reasonForAdmission', 'presentingComplaint', 'chiefComplaint'] },
  { key: 'admissionDiagnosis', label: 'Admission diagnosis', group: 'Admission', type: 'area', placeholder: 'Provisional / working diagnosis on admission', aliases: ['admittingDiagnosis', 'provisionalDiagnosis'] },

  { key: 'hospitalCourse', label: 'Hospital course', group: 'Hospital course', type: 'area', placeholder: 'Treatment given, response, complications', aliases: ['course', 'clinicalCourse'] },
  { key: 'procedures', label: 'Procedures', group: 'Hospital course', type: 'area', placeholder: 'Procedures / surgeries with dates', aliases: ['proceduresDone', 'surgeries'] },
  { key: 'keyResults', label: 'Key results', group: 'Hospital course', type: 'area', placeholder: 'Important labs and imaging', aliases: ['results', 'investigations', 'labs'] },

  { key: 'finalDiagnosis', label: 'Final diagnosis', group: 'Diagnosis', type: 'area', placeholder: 'Principal diagnosis at discharge', aliases: ['dischargeDiagnosis', 'diagnosis', 'diagnoses'] },
  { key: 'secondaryDiagnoses', label: 'Secondary diagnoses', group: 'Diagnosis', type: 'area', placeholder: 'Comorbidities, one per line', aliases: ['comorbidities', 'secondaryDiagnosis'] },

  { key: 'dischargeCondition', label: 'Condition at discharge', group: 'Discharge', type: 'choice',
    options: ['Improved', 'Stable', 'Unchanged', 'Deteriorated'], aliases: ['conditionAtDischarge', 'condition'] },
  { key: 'dischargedTo', label: 'Discharged to', group: 'Discharge', type: 'choice',
    options: ['Home', 'Home with care', 'Facility', 'Transfer', 'LAMA'], aliases: ['disposition', 'dischargeDisposition'] },

  { key: 'dischargeMedications', label: 'Discharge medications', group: 'Medications', type: 'area', placeholder: 'Drug, dose, route, frequency, duration — one per line', aliases: ['medications', 'meds', 'prescriptions'] },
  { key: 'medicationChanges', label: 'Changes from before admission', group: 'Medications', type: 'area', placeholder: 'New / stopped / changed medicines', aliases: ['stoppedMedications', 'changedMedications'] },

  { key: 'diet', label: 'Diet', group: 'Instructions', type: 'text', quick: ['Regular', 'Soft', 'Diabetic', 'Low salt', 'Renal'] },
  { key: 'activity', label: 'Activity', group: 'Instructions', type: 'text', quick: ['As tolerated', 'Light activity', 'Bed rest', 'No driving', 'No lifting'] },
  { key: 'instructions', label: 'Patient instructions', group: 'Instructions', type: 'area', placeholder: 'Wound care, devices, self-care', aliases: ['patientInstructions', 'education', 'counselling'] },
  { key: 'warningSigns', label: 'Return if', group: 'Instructions', type: 'area', placeholder: 'Warning signs to come back for', aliases: ['redFlags', 'returnPrecautions'] },

  { key: 'followUp', label: 'Follow-up', group: 'Follow-up', type: 'text', quick: ['1 week', '2 weeks', '1 month', 'PRN'], aliases: ['followUpAppointment', 'review', 'nextReview'] },
  { key: 'pendingResults', label: 'Pending results', group: 'Follow-up', type: 'area', placeholder: 'Tests awaited at discharge', aliases: ['pending', 'pendingTests'] },
];

export function blankDischargeSummary(): DischargeSummary {
  return { ...(Object.fromEntries(DISCHARGE_SUMMARY_FIELDS.map(f => [f.key, ''])) as unknown as DischargeSummaryText), VitalID: null, Vitals: [], VitalsAt: null };
}

/** Flattens any scribe JSON (nested sections, SOAP, arrays) into lowercase key -> text. First key wins. */
function flatten(node: unknown, out: Map<string, string>): void {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const key = k.toLowerCase();
    if (v == null || v === '') continue;
    if (typeof v !== 'object') {
      if (!out.has(key)) out.set(key, String(v));
    } else if (Array.isArray(v)) {
      const lines = v.map(i => (i && typeof i === 'object')
        ? Object.values(i).filter(x => x != null && typeof x !== 'object').join(' ')
        : String(i)).filter(Boolean);
      if (lines.length && !out.has(key)) out.set(key, lines.join('\n'));
      v.forEach(i => flatten(i, out));
    } else {
      flatten(v, out);
    }
  }
}

/** Maps the scribe document (ScribeDataJson) onto discharge-summary fields. */
export function mapScribeDocument(doc: unknown): Partial<DischargeSummaryText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<DischargeSummaryText> = {};
  for (const f of DISCHARGE_SUMMARY_FIELDS) {
    const hit = [f.key, ...(f.aliases ?? [])].map(k => flat.get(k.toLowerCase())).find(Boolean)?.trim();
    if (!hit) continue;
    if (f.type === 'choice') {
      const opt = f.options?.find(o => o.toLowerCase() === hit.toLowerCase());
      if (opt) result[f.key] = opt;
    } else if (f.type === 'number') {
      const n = hit.replace(/,/g, '').match(/-?\d+(\.\d+)?/)?.[0];
      if (n) result[f.key] = n;
    } else {
      result[f.key] = hit;
    }
  }
  return result;
}
