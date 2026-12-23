import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Consultation sections. Vitals are recorded in gs-vitals-menu. Keys = scribe JSON keys (Profiles/ClinicConsultationSchema.json). */
export interface ConsultationText {
  chiefComplaint: string; clinicalSummary: string;
  historyOfPresentIllness: string; reviewOfSystems: string; pastMedicalHistory: string; pastSurgicalHistory: string;
  familyHistory: string; socialHistory: string; medications: string; allergies: string;
  physicalExamination: string;
  assessment: string; diagnoses: string; icd10Codes: string;
  plan: string; prescriptions: string; labOrders: string; imagingOrders: string; procedures: string; referrals: string;
  followUp: string; patientInstructions: string;
  cptCodes: string;
}
export type ConsultationKey = keyof ConsultationText;

export interface Consultation extends ConsultationText {
  VitalID: string | null;   // vitals saved with this consultation (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface ConsultationField {
  key: ConsultationKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice';
  list?: 'items' | 'codes'; // saved as an array: one item per line / "CODE description" per line
  placeholder?: string;
  suffix?: string;
  options?: string[];
  quick?: string[];
  aliases?: string[];       // older / other keys for the same field
}

export interface ConsultationGroup { name: string; icon: string; }

export const CONSULTATION_GROUPS: ConsultationGroup[] = [
  { name: 'Visit', icon: 'assignment' },
  { name: 'History', icon: 'history_edu' },
  { name: 'Examination', icon: 'person_search' },
  { name: 'Assessment', icon: 'psychology' },
  { name: 'Plan', icon: 'medication' },
  { name: 'Billing', icon: 'receipt_long' },
];

export const CONSULTATION_FIELDS: ConsultationField[] = [
  { key: 'chiefComplaint', label: 'Chief complaint', group: 'Visit', type: 'text', placeholder: 'Main reason for the visit' },
  { key: 'clinicalSummary', label: 'Clinical summary', group: 'Visit', type: 'area', placeholder: 'Short summary of the visit', aliases: ['visitSummary'] },

  { key: 'historyOfPresentIllness', label: 'History of present illness', group: 'History', type: 'area', placeholder: 'Onset, duration, character, associated symptoms', aliases: ['hpi'] },
  { key: 'reviewOfSystems', label: 'Review of systems', group: 'History', type: 'area', aliases: ['ros'] },
  { key: 'pastMedicalHistory', label: 'Past medical history', group: 'History', type: 'area' },
  { key: 'pastSurgicalHistory', label: 'Past surgical history', group: 'History', type: 'area' },
  { key: 'familyHistory', label: 'Family history', group: 'History', type: 'area' },
  { key: 'socialHistory', label: 'Social history', group: 'History', type: 'area', placeholder: 'Tobacco, alcohol, occupation, travel' },
  { key: 'medications', label: 'Current medications', group: 'History', type: 'area', list: 'items', placeholder: 'One per line', aliases: ['currentMedications'] },
  { key: 'allergies', label: 'Allergies', group: 'History', type: 'area', list: 'items', placeholder: 'One per line' },

  { key: 'physicalExamination', label: 'Physical examination', group: 'Examination', type: 'area', placeholder: 'General and systemic findings', aliases: ['physicalExam'] },

  { key: 'assessment', label: 'Assessment', group: 'Assessment', type: 'area', placeholder: 'Clinical impression' },
  { key: 'diagnoses', label: 'Diagnoses', group: 'Assessment', type: 'area', list: 'items', placeholder: 'One per line' },
  { key: 'icd10Codes', label: 'ICD-10 codes', group: 'Assessment', type: 'area', list: 'codes', placeholder: 'One per line, e.g. R50.9 Fever, unspecified', aliases: ['icd10'] },

  { key: 'plan', label: 'Plan', group: 'Plan', type: 'area', placeholder: 'Management plan' },
  { key: 'prescriptions', label: 'Prescriptions', group: 'Plan', type: 'area', list: 'items', placeholder: 'Drug, dose, route, frequency, duration — one per line' },
  { key: 'labOrders', label: 'Lab orders', group: 'Plan', type: 'area', list: 'items', placeholder: 'One per line' },
  { key: 'imagingOrders', label: 'Imaging orders', group: 'Plan', type: 'area', list: 'items', placeholder: 'One per line' },
  { key: 'procedures', label: 'Procedures', group: 'Plan', type: 'area', list: 'items', placeholder: 'One per line' },
  { key: 'referrals', label: 'Referrals', group: 'Plan', type: 'area', list: 'items', placeholder: 'One per line' },
  { key: 'followUp', label: 'Follow-up', group: 'Plan', type: 'text', quick: ['3 days', '1 week', '2 weeks', '1 month', 'PRN'] },
  { key: 'patientInstructions', label: 'Patient instructions', group: 'Plan', type: 'area' },

  { key: 'cptCodes', label: 'CPT codes', group: 'Billing', type: 'area', list: 'codes', placeholder: 'One per line, e.g. 99213 Office visit', aliases: ['cpt'] },
];

export function blankConsultation(): Consultation {
  return { ...(Object.fromEntries(CONSULTATION_FIELDS.map(f => [f.key, ''])) as unknown as ConsultationText), VitalID: null, Vitals: [], VitalsAt: null };
}

/** "Not documented", "", null → true */
export function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  const s = String(v).trim().replace(/\.$/, '');
  return s === '' || s.toLowerCase() === 'not documented';
}

/** Any JSON value → field text: lists one per line, codes "CODE description", "Not documented" → ''. */
export function textOf(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return isMissing(v) ? '' : v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(textOf).filter(Boolean).join('\n');
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('code' in o || 'description' in o) return `${textOf(o['code'])} ${textOf(o['description'])}`.trim();
    if (typeof o['text'] === 'string') return textOf(o['text']);
    return Object.values(o).map(textOf).filter(Boolean).join(', ');
  }
  return '';
}

/** Scribe document or saved note (any key case, nested or flat) → field texts. */
export function mapScribeDocument(doc: unknown): Partial<ConsultationText> {
  const flat = new Map<string, unknown>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const key = k.toLowerCase();
      if (!flat.has(key) || !textOf(flat.get(key))) flat.set(key, v);
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v);
    }
  };
  walk(doc);
  const result: Partial<ConsultationText> = {};
  for (const f of CONSULTATION_FIELDS) {
    const t = [f.key, ...(f.aliases ?? [])].map(k => textOf(flat.get(k.toLowerCase()))).find(Boolean);
    if (t) result[f.key] = t;
  }
  return result;
}

/** Fields → scribe-format JSON (lists as arrays, codes as {code, description}), as saved before. */
export function toScribeFormat(d: Consultation): Record<string, unknown> {
  const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);
  const out: Record<string, unknown> = {};
  for (const f of CONSULTATION_FIELDS) {
    const v = d[f.key] ?? '';
    out[f.key] = f.list === 'codes'
      ? lines(v).map(l => { const [code, ...rest] = l.split(/\s+/); return { code, description: rest.join(' ') }; })
      : f.list === 'items' ? lines(v) : (v.trim() || 'Not documented');
  }
  out['VitalID'] = d.VitalID;
  return out;
}
