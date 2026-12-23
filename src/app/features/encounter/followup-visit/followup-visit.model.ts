import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Follow-up visit sections. Vitals are recorded in gs-vitals-menu. */
export interface FollowupVisitText {
  reasonForVisit: string; visitMode: string; previousDiagnosis: string;
  overallProgress: string; intervalHistory: string; newSymptoms: string; hospitalizations: string; patientConcerns: string;
  medicationReview: string; adherence: string; sideEffects: string;
  resultsReview: string; examination: string;
  progress: string; assessment: string; goalsProgress: string; icd10Codes: string;
  plan: string; medicationChanges: string; orders: string; referrals: string; patientInstructions: string; precautions: string;
  followUpInterval: string; followUpReason: string; testsBeforeNextVisit: string;
}
export type FollowupVisitKey = keyof FollowupVisitText;

export interface FollowupVisitNote extends FollowupVisitText {
  VitalID: string | null;   // vitals saved with this visit (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface FollowupVisitField {
  key: FollowupVisitKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice' | 'codes';   // codes: rows of code + description
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // other / older keys for this field (older saved visits, other scribe modes)
}

export interface FollowupVisitGroup { name: string; icon: string; }

export const FOLLOWUP_VISIT_GROUPS: FollowupVisitGroup[] = [
  { name: 'Visit', icon: 'assignment' },
  { name: 'Since last visit', icon: 'history_edu' },
  { name: 'Medications', icon: 'medication' },
  { name: 'Results & examination', icon: 'monitor_heart' },
  { name: 'Assessment', icon: 'psychology' },
  { name: 'Plan', icon: 'task_alt' },
  { name: 'Next follow-up', icon: 'event_repeat' },
];

/** Keys match Profiles/FollowupVisitSchema.json in the Scribe API. */
export const FOLLOWUP_VISIT_FIELDS: FollowupVisitField[] = [
  { key: 'reasonForVisit', label: 'Reason for follow-up', group: 'Visit', type: 'text', placeholder: 'What this visit is following up', aliases: ['reason', 'chiefComplaint'] },
  { key: 'visitMode', label: 'Visit mode', group: 'Visit', type: 'choice', options: ['In person', 'Video', 'Phone'] },
  { key: 'previousDiagnosis', label: 'Known conditions / previous diagnosis', group: 'Visit', type: 'area', placeholder: 'Conditions being followed up', aliases: ['knownConditions', 'pastMedicalHistory'] },

  { key: 'overallProgress', label: 'Since last visit', group: 'Since last visit', type: 'choice', options: ['Improved', 'Same', 'Worse'], aliases: ['overall'] },
  { key: 'intervalHistory', label: 'Interval history', group: 'Since last visit', type: 'area', placeholder: 'What happened since the last visit: symptoms, home readings, lifestyle', aliases: ['summary', 'intervalSummary', 'historyOfPresentIllness', 'hpi'] },
  { key: 'newSymptoms', label: 'New symptoms', group: 'Since last visit', type: 'area', placeholder: 'One per line' },
  { key: 'hospitalizations', label: 'Hospital visits / admissions', group: 'Since last visit', type: 'text', quick: ['None'], aliases: ['hospitalisations', 'admissions'] },
  { key: 'patientConcerns', label: 'Patient concerns', group: 'Since last visit', type: 'area', aliases: ['concerns'] },

  { key: 'medicationReview', label: 'Current medications', group: 'Medications', type: 'area', placeholder: 'Drug, dose, frequency — one per line', aliases: ['medications', 'currentMedications'] },
  { key: 'adherence', label: 'Adherence', group: 'Medications', type: 'choice', options: ['Good', 'Partial', 'Poor'] },
  { key: 'sideEffects', label: 'Side effects', group: 'Medications', type: 'text', quick: ['None'] },

  { key: 'resultsReview', label: 'Results reviewed', group: 'Results & examination', type: 'area', placeholder: 'Test: previous → current (unit), one per line', aliases: ['results', 'labs', 'investigations'] },
  { key: 'examination', label: 'Examination', group: 'Results & examination', type: 'area', placeholder: 'Findings today', aliases: ['physicalExamination', 'physicalExam'] },

  { key: 'progress', label: 'Progress', group: 'Assessment', type: 'choice', options: ['Improving', 'Stable', 'Worsening', 'Resolved'] },
  { key: 'assessment', label: 'Assessment', group: 'Assessment', type: 'area', placeholder: 'Clinical impression', aliases: ['assessmentSummary', 'impression'] },
  { key: 'goalsProgress', label: 'Treatment goals', group: 'Assessment', type: 'area', placeholder: 'Goal: target → now, one per line (BP, HbA1c, weight …)', aliases: ['goals'] },
  { key: 'icd10Codes', label: 'ICD-10 codes', group: 'Assessment', type: 'codes', aliases: ['icd10', 'diagnoses'] },

  { key: 'plan', label: 'Plan', group: 'Plan', type: 'area', placeholder: 'Overall plan', aliases: ['planSummary', 'treatmentPlan'] },
  { key: 'medicationChanges', label: 'Medication changes', group: 'Plan', type: 'area', placeholder: 'Start / change / stop — one per line', aliases: ['prescriptions'] },
  { key: 'orders', label: 'Orders', group: 'Plan', type: 'area', placeholder: 'Labs, imaging — one per line', aliases: ['labOrders', 'investigationsOrdered'] },
  { key: 'referrals', label: 'Referrals', group: 'Plan', type: 'area', placeholder: 'One per line' },
  { key: 'patientInstructions', label: 'Patient education', group: 'Plan', type: 'area', aliases: ['education', 'instructions'] },
  { key: 'precautions', label: 'Return precautions', group: 'Plan', type: 'area', placeholder: 'When to come back earlier', aliases: ['returnPrecautions', 'redFlags'] },

  { key: 'followUpInterval', label: 'Next visit in', group: 'Next follow-up', type: 'text', quick: ['2 weeks', '4 weeks', '3 months', '6 months', 'As needed'], aliases: ['followUp', 'nextReview', 'interval'] },
  { key: 'followUpReason', label: 'Purpose of next visit', group: 'Next follow-up', type: 'text', aliases: ['nextVisitReason'] },
  { key: 'testsBeforeNextVisit', label: 'Tests before next visit', group: 'Next follow-up', type: 'text', aliases: ['testsBefore'] },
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

export function blankFollowupVisit(): FollowupVisitNote {
  return { ...(Object.fromEntries(FOLLOWUP_VISIT_FIELDS.map(f => [f.key, ''])) as unknown as FollowupVisitText), VitalID: null, Vitals: [], VitalsAt: null };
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
        ? ('code' in i || 'Code' in i
            ? `${(i as any).code ?? (i as any).Code ?? ''} ${(i as any).description ?? (i as any).Description ?? ''}`.trim()   // ICD-10 row
            : Object.values(i).filter(x => x != null && typeof x !== 'object' && String(x) !== '').join(' '))
        : String(i)).filter(x => x && !missing(x));
      if (lines.length && !out.has(key)) out.set(key, lines.join('\n'));
      v.forEach(i => flatten(i, out));
    } else {
      flatten(v, out);
    }
  }
}

/** Maps the scribe document (ScribeDataJson) or a saved visit onto the fields. */
export function mapScribeDocument(doc: unknown): Partial<FollowupVisitText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<FollowupVisitText> = {};
  for (const f of FOLLOWUP_VISIT_FIELDS) {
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
