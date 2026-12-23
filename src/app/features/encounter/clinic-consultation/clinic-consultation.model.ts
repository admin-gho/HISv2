import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Clinic consultation sections. Vitals are recorded in gs-vitals-menu. */
export interface ClinicConsultationText {
  chiefComplaint: string; clinicalSummary: string;
  historyOfPresentIllness: string; reviewOfSystems: string;
  pastMedicalHistory: string; pastSurgicalHistory: string; familyHistory: string; socialHistory: string;
  medications: string; allergies: string;
  physicalExamination: string; results: string;
  assessment: string; diagnoses: string; icd10Codes: string;
  plan: string; prescriptions: string; labOrders: string; imagingOrders: string; procedures: string; referrals: string;
  patientInstructions: string; followUp: string;
  cptCodes: string;
}
export type ClinicConsultationKey = keyof ClinicConsultationText;

export interface ClinicConsultation extends ClinicConsultationText {
  VitalID: string | null;   // vitals saved with this consultation (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface ClinicConsultationField {
  key: ClinicConsultationKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice' | 'codes';   // codes: rows of code + description
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // other / older keys for this field (older saved consultations)
}

export interface ClinicConsultationGroup { name: string; icon: string; }

export const CLINIC_CONSULTATION_GROUPS: ClinicConsultationGroup[] = [
  { name: 'Visit', icon: 'assignment' },
  { name: 'History', icon: 'history_edu' },
  { name: 'Examination', icon: 'stethoscope' },
  { name: 'Assessment', icon: 'psychology' },
  { name: 'Plan', icon: 'medication' },
  { name: 'Follow-up & billing', icon: 'event' },
];

/** Keys match Profiles/ClinicConsultationSchema.json in the Scribe API. */
export const CLINIC_CONSULTATION_FIELDS: ClinicConsultationField[] = [
  { key: 'chiefComplaint', label: 'Chief complaint', group: 'Visit', type: 'text', placeholder: 'Main reason for the visit' },
  { key: 'clinicalSummary', label: 'Clinical summary', group: 'Visit', type: 'area', placeholder: 'Short summary of the visit', aliases: ['visitSummary'] },

  { key: 'historyOfPresentIllness', label: 'History of present illness', group: 'History', type: 'area', placeholder: 'Onset, duration, character, severity, associated symptoms', aliases: ['hpi'] },
  { key: 'reviewOfSystems', label: 'Review of systems', group: 'History', type: 'area', placeholder: 'Positives and pertinent negatives', aliases: ['ros'] },
  { key: 'pastMedicalHistory', label: 'Past medical history', group: 'History', type: 'area' },
  { key: 'pastSurgicalHistory', label: 'Past surgical history', group: 'History', type: 'area' },
  { key: 'familyHistory', label: 'Family history', group: 'History', type: 'area' },
  { key: 'socialHistory', label: 'Social history', group: 'History', type: 'area', placeholder: 'Tobacco, alcohol, occupation, travel' },
  { key: 'medications', label: 'Current medications', group: 'History', type: 'area', placeholder: 'One per line', aliases: ['currentMedications'] },
  { key: 'allergies', label: 'Allergies', group: 'History', type: 'area', placeholder: 'One per line, with reaction' },

  { key: 'physicalExamination', label: 'Physical examination', group: 'Examination', type: 'area', placeholder: 'General and systemic findings', aliases: ['physicalExam', 'examination'] },
  { key: 'results', label: 'Results reviewed', group: 'Examination', type: 'area', placeholder: 'Labs, imaging or reports discussed', aliases: ['investigations', 'resultsReviewed'] },

  { key: 'assessment', label: 'Assessment', group: 'Assessment', type: 'area', placeholder: 'Clinical impression', aliases: ['impression'] },
  { key: 'diagnoses', label: 'Diagnoses', group: 'Assessment', type: 'area', placeholder: 'One per line', aliases: ['diagnosis'] },
  { key: 'icd10Codes', label: 'ICD-10 codes', group: 'Assessment', type: 'codes', aliases: ['icd10'] },

  { key: 'plan', label: 'Plan', group: 'Plan', type: 'area', placeholder: 'Management plan', aliases: ['treatmentPlan'] },
  { key: 'prescriptions', label: 'Prescriptions', group: 'Plan', type: 'area', placeholder: 'Drug, dose, route, frequency, duration — one per line' },
  { key: 'labOrders', label: 'Lab orders', group: 'Plan', type: 'area', placeholder: 'One per line' },
  { key: 'imagingOrders', label: 'Imaging orders', group: 'Plan', type: 'area', placeholder: 'One per line' },
  { key: 'procedures', label: 'Procedures', group: 'Plan', type: 'area', placeholder: 'One per line' },
  { key: 'referrals', label: 'Referrals', group: 'Plan', type: 'area', placeholder: 'One per line' },

  { key: 'patientInstructions', label: 'Patient instructions', group: 'Follow-up & billing', type: 'area', placeholder: 'Advice given to the patient', aliases: ['instructions', 'education'] },
  { key: 'followUp', label: 'Follow-up', group: 'Follow-up & billing', type: 'text', quick: ['3 days', '1 week', '2 weeks', '1 month', 'PRN'], aliases: ['nextReview'] },
  { key: 'cptCodes', label: 'CPT codes (suggested)', group: 'Follow-up & billing', type: 'area', placeholder: 'One per line, e.g. 99213 Office visit', aliases: ['cpt'] },
];

/** One ICD-10 row. Stored in the field text as "CODE<tab>Description" per line. */
export interface CodeRow { code: string; description: string; }

/** Field text → rows. Accepts "CODE<tab>Description" and the scribe's "CODE Description". */
export function parseCodes(text: string): CodeRow[] {
  if (!text) return [];
  return text.split('\n').map(line => {
    const tab = line.indexOf('\t');
    if (tab >= 0) return { code: line.slice(0, tab), description: line.slice(tab + 1) };
    const t = line.trim(), sp = t.search(/\s/);
    return sp < 0 ? { code: t, description: '' } : { code: t.slice(0, sp), description: t.slice(sp + 1).trim() };
  });
}

/** Rows → field text. */
export function formatCodes(rows: CodeRow[]): string {
  return rows.map(r => `${r.code}\t${r.description}`).join('\n');
}

export function blankClinicConsultation(): ClinicConsultation {
  return { ...(Object.fromEntries(CLINIC_CONSULTATION_FIELDS.map(f => [f.key, ''])) as unknown as ClinicConsultationText), VitalID: null, Vitals: [], VitalsAt: null };
}

/** "Not documented" / empty → true */
const missing = (v: unknown) => v == null || /^\s*(not documented\.?)?\s*$/i.test(String(v));

/** Flattens any scribe JSON or saved note (nested, SOAP, arrays, PascalCase) into lowercase key -> text. First key wins. */
function flatten(node: unknown, out: Map<string, string>): void {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const key = k.toLowerCase();
    if (missing(v)) continue;
    if (typeof v !== 'object') {
      if (!out.has(key)) out.set(key, String(v));
    } else if (Array.isArray(v)) {
      const lines = v.map(i => (i && typeof i === 'object')
        ? ('code' in i ? `${(i as any).code ?? ''} ${(i as any).description ?? ''}`.trim()        // ICD-10 / CPT row
          : Object.values(i).filter(x => x != null && typeof x !== 'object').join(' '))
        : String(i)).filter(x => x && !missing(x));
      if (lines.length && !out.has(key)) out.set(key, lines.join('\n'));
      v.forEach(i => flatten(i, out));
    } else {
      flatten(v, out);
    }
  }
}

/** Maps the scribe document (ScribeDataJson) or a saved consultation onto the fields. */
export function mapScribeDocument(doc: unknown): Partial<ClinicConsultationText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<ClinicConsultationText> = {};
  for (const f of CLINIC_CONSULTATION_FIELDS) {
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
