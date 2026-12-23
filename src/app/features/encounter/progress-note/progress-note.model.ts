import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Progress note sections (SOAP). Vitals are recorded in gs-vitals-menu. */
export interface ProgressNoteText {
  intervalHistory: string; symptoms: string; patientConcerns: string;
  examination: string; results: string;
  assessment: string; activeProblems: string; clinicalStatus: string;
  plan: string; medicationChanges: string; ordersConsults: string; education: string;
  followUp: string; goals: string;
}
export type ProgressNoteKey = keyof ProgressNoteText;

export interface ProgressNote extends ProgressNoteText {
  VitalID: string | null;   // vitals saved with this note (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface ProgressNoteField {
  key: ProgressNoteKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice';
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // other keys the scribe document may use for this field
}

export interface ProgressNoteGroup { name: string; icon: string; }

export const PROGRESS_NOTE_GROUPS: ProgressNoteGroup[] = [
  { name: 'Subjective', icon: 'record_voice_over' },
  { name: 'Objective', icon: 'stethoscope' },
  { name: 'Assessment', icon: 'assignment' },
  { name: 'Plan', icon: 'checklist' },
  { name: 'Follow-up', icon: 'event' },
];

/** Keys match Profiles/ProgressNoteSchema.json in the Scribe API. */
export const PROGRESS_NOTE_FIELDS: ProgressNoteField[] = [
  { key: 'intervalHistory', label: 'Interval history', group: 'Subjective', type: 'area', placeholder: 'Since the last note: events, response to treatment', aliases: ['interval', 'events', 'hpi'] },
  { key: 'symptoms', label: 'Current symptoms', group: 'Subjective', type: 'area', placeholder: 'What the patient reports today', aliases: ['subjective', 'complaints', 'chiefComplaint'] },
  { key: 'patientConcerns', label: 'Patient / family concerns', group: 'Subjective', type: 'area', placeholder: 'Questions, worries, preferences', aliases: ['concerns', 'familyConcerns'] },

  { key: 'examination', label: 'Examination', group: 'Objective', type: 'area', placeholder: 'General and focused examination findings', aliases: ['objective', 'physicalExam', 'physicalExamination', 'exam'] },
  { key: 'results', label: 'Results', group: 'Objective', type: 'area', placeholder: 'Labs, imaging, other results with trends', aliases: ['investigations', 'labs', 'resultsReviewed'] },

  { key: 'assessment', label: 'Assessment', group: 'Assessment', type: 'area', placeholder: 'Clinical impression today', aliases: ['impression', 'diagnosis', 'diagnoses'] },
  { key: 'activeProblems', label: 'Active problems', group: 'Assessment', type: 'area', placeholder: 'One problem per line', aliases: ['problems', 'problemList'] },
  { key: 'clinicalStatus', label: 'Clinical status', group: 'Assessment', type: 'choice',
    options: ['Improving', 'Stable', 'Unchanged', 'Worsening'], aliases: ['status', 'condition'] },

  { key: 'plan', label: 'Plan', group: 'Plan', type: 'area', placeholder: 'Management plan', aliases: ['treatmentPlan', 'management'] },
  { key: 'medicationChanges', label: 'Medication changes', group: 'Plan', type: 'area', placeholder: 'Started / stopped / dose changes', aliases: ['medications', 'meds', 'prescriptions'] },
  { key: 'ordersConsults', label: 'Orders & consults', group: 'Plan', type: 'area', placeholder: 'Tests ordered, referrals, consults', aliases: ['orders', 'consults', 'referrals', 'investigationsOrdered'] },
  { key: 'education', label: 'Patient education', group: 'Plan', type: 'area', placeholder: 'Counselling and instructions given', aliases: ['counselling', 'counseling', 'patientInstructions', 'instructions'] },

  { key: 'followUp', label: 'Follow-up', group: 'Follow-up', type: 'text', quick: ['Tomorrow', 'In 2 days', '1 week', '2 weeks', 'PRN'], aliases: ['nextReview', 'review'] },
  { key: 'goals', label: 'Goals / discharge criteria', group: 'Follow-up', type: 'area', placeholder: 'What needs to happen next', aliases: ['dischargeCriteria', 'targets'] },
];

export function blankProgressNote(): ProgressNote {
  return { ...(Object.fromEntries(PROGRESS_NOTE_FIELDS.map(f => [f.key, ''])) as unknown as ProgressNoteText), VitalID: null, Vitals: [], VitalsAt: null };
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

/** Maps the scribe document (ScribeDataJson) onto progress-note fields. */
export function mapScribeDocument(doc: unknown): Partial<ProgressNoteText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<ProgressNoteText> = {};
  for (const f of PROGRESS_NOTE_FIELDS) {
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
