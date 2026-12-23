/** ICD-10 / CPT code row (same shape as the scribe output). */
export interface CodeRow {
  code: string;
  description: string;
  evidence?: string;
}

/** text = one text box; list = one item per line; codes = code + description rows. */
export type FieldKind = 'text' | 'list' | 'codes';

export interface FieldDef {
  key: string;          // property name in the scribe JSON
  label: string;
  kind: FieldKind;
  rows?: number;        // textarea height
}

export interface FieldGroup {
  title: string;
  icon: string;
  fields: FieldDef[];
}

/** Every field of the scribe document, grouped as the provider reads a note. */
export const FIELD_GROUPS: FieldGroup[] = [
  {
    title: 'Visit', icon: 'assignment', fields: [
      { key: 'chiefComplaint', label: 'Chief complaint', kind: 'text', rows: 2 },
      { key: 'clinicalSummary', label: 'Clinical summary', kind: 'text', rows: 4 },
    ],
  },
  {
    title: 'History', icon: 'history_edu', fields: [
      { key: 'historyOfPresentIllness', label: 'History of present illness', kind: 'text', rows: 5 },
      { key: 'reviewOfSystems', label: 'Review of systems', kind: 'text', rows: 3 },
      { key: 'pastMedicalHistory', label: 'Past medical history', kind: 'text', rows: 2 },
      { key: 'pastSurgicalHistory', label: 'Past surgical history', kind: 'text', rows: 2 },
      { key: 'familyHistory', label: 'Family history', kind: 'text', rows: 2 },
      { key: 'socialHistory', label: 'Social history', kind: 'text', rows: 2 },
      { key: 'medications', label: 'Current medications', kind: 'list', rows: 3 },
      { key: 'allergies', label: 'Allergies', kind: 'list', rows: 2 },
    ],
  },
  {
    title: 'Examination', icon: 'person_search', fields: [
      { key: 'vitals', label: 'Vitals', kind: 'list', rows: 3 },
      { key: 'physicalExamination', label: 'Physical examination', kind: 'text', rows: 4 },
    ],
  },
  {
    title: 'Assessment', icon: 'psychology', fields: [
      { key: 'assessment', label: 'Assessment', kind: 'text', rows: 4 },
      { key: 'diagnoses', label: 'Diagnoses', kind: 'list', rows: 3 },
      { key: 'icd10Codes', label: 'ICD-10 codes', kind: 'codes' },
    ],
  },
  {
    title: 'Plan', icon: 'medication', fields: [
      { key: 'plan', label: 'Plan', kind: 'text', rows: 4 },
      { key: 'prescriptions', label: 'Prescriptions', kind: 'list', rows: 3 },
      { key: 'labOrders', label: 'Lab orders', kind: 'list', rows: 3 },
      { key: 'imagingOrders', label: 'Imaging orders', kind: 'list', rows: 2 },
      { key: 'procedures', label: 'Procedures', kind: 'list', rows: 2 },
      { key: 'referrals', label: 'Referrals', kind: 'list', rows: 2 },
      { key: 'followUp', label: 'Follow-up', kind: 'text', rows: 2 },
      { key: 'patientInstructions', label: 'Patient instructions', kind: 'text', rows: 3 },
    ],
  },
  {
    title: 'Billing', icon: 'receipt_long', fields: [
      { key: 'cptCodes', label: 'CPT codes', kind: 'codes' },
    ],
  },
];

export const ALL_FIELDS: FieldDef[] = FIELD_GROUPS.flatMap(g => g.fields);

// ================= helpers =================

/** "Not documented", "", null → true */
export function isMissing(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  const s = String(v).trim().replace(/\.$/, '');
  return s === '' || s.toLowerCase() === 'not documented';
}

/** Any scribe value → plain text (objects as "Key: value", arrays one per line). Missing → ''. */
export function toText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return isMissing(v) ? '' : v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(toText).filter(x => x).join('\n');
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o['text'] === 'string') return toText(o['text']);
    return Object.entries(o)
      .map(([k, x]) => { const t = toText(x); return t ? `${label(k)}: ${t}` : ''; })
      .filter(x => x).join(', ');
  }
  return '';
}

/** List value → items (missing ones removed). */
export function toItems(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(toText).filter(x => x);
  const t = toText(v);
  return t ? t.split('\n').map(x => x.trim()).filter(x => x) : [];
}

/** Code list value → rows. */
export function toCodes(v: unknown): CodeRow[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(x => x && typeof x === 'object')
    .map((x: any) => ({ code: String(x.code ?? '').trim(), description: String(x.description ?? '').trim(), evidence: x.evidence ? String(x.evidence) : undefined }))
    .filter(x => x.code || x.description);
}

/** Lines typed in a textarea → items. */
export function linesToItems(text: string): string[] {
  return (text ?? '').split('\n').map(x => x.trim()).filter(x => x);
}

/** Same text, ignoring spaces and blank lines (for "edited?" checks). */
export function sameText(a: string, b: string): boolean {
  const n = (s: string) => (s ?? '').split('\n').map(x => x.trim()).filter(x => x).join('\n');
  return n(a) === n(b);
}

export function sameCodes(a: CodeRow[], b: CodeRow[]): boolean {
  const n = (r: CodeRow[]) => r.filter(x => x.code.trim() || x.description.trim())
    .map(x => `${x.code.trim()}|${x.description.trim()}`).join('\n');
  return n(a) === n(b);
}

/** camelCase → "Camel case" */
function label(k: string): string {
  const s = k.replace(/([A-Z])/g, ' $1').toLowerCase().trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
