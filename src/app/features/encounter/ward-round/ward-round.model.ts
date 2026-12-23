import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Sections filled by scribe or manual entry. Vitals are recorded in gs-vitals-menu. */
export interface WardRoundText {
  intakeMl: string; outputMl: string;
  overnightEvents: string; complaints: string;
  generalExam: string; systemicExam: string;
  investigationsReviewed: string; investigationsOrdered: string;
  assessment: string; plan: string; medicationChanges: string;
  diet: string; ivFluids: string; nursingInstructions: string;
  disposition: string; nextReview: string;
}
export type WardRoundKey = keyof WardRoundText;

export interface WardRound extends WardRoundText {
  VitalID: string | null;   // vitals saved during this round (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface WardRoundField {
  key: WardRoundKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice';
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // keys the scribe document may use for this field
}

export interface WardRoundGroup { name: string; icon: string; }

export const WARD_ROUND_GROUPS: WardRoundGroup[] = [
  { name: 'Intake & Output', icon: 'water_drop' },
  { name: 'Subjective', icon: 'record_voice_over' },
  { name: 'Examination', icon: 'stethoscope' },
  { name: 'Investigations', icon: 'biotech' },
  { name: 'Assessment & Plan', icon: 'assignment' },
  { name: 'Disposition', icon: 'exit_to_app' },
];

export const WARD_ROUND_FIELDS: WardRoundField[] = [
  { key: 'intakeMl', label: 'Intake', group: 'Intake & Output', type: 'number', suffix: 'ml', placeholder: '24 h total', aliases: ['intake'] },
  { key: 'outputMl', label: 'Output', group: 'Intake & Output', type: 'number', suffix: 'ml', placeholder: '24 h total', aliases: ['output', 'urineOutput'] },

  { key: 'overnightEvents', label: 'Overnight events', group: 'Subjective', type: 'area', placeholder: 'Events since last review', aliases: ['events', 'overnight', 'interval history'] },
  { key: 'complaints', label: 'Current complaints', group: 'Subjective', type: 'area', placeholder: 'What the patient reports today', aliases: ['subjective', 'chiefComplaint', 'history', 'hpi'] },

  { key: 'generalExam', label: 'General examination', group: 'Examination', type: 'area', placeholder: 'Conscious, oriented, pallor, icterus, oedema…', aliases: ['objective', 'examination', 'physicalExam'] },
  { key: 'systemicExam', label: 'Systemic examination', group: 'Examination', type: 'area', placeholder: 'CVS, RS, P/A, CNS', aliases: ['systemic', 'systemicExamination'] },

  { key: 'investigationsReviewed', label: 'Results reviewed', group: 'Investigations', type: 'area', placeholder: 'Labs, imaging reviewed today', aliases: ['investigations', 'labs', 'results'] },
  { key: 'investigationsOrdered', label: 'Investigations ordered', group: 'Investigations', type: 'area', placeholder: 'New tests ordered', aliases: ['orders', 'ordered', 'labOrders'] },

  { key: 'assessment', label: 'Assessment / Impression', group: 'Assessment & Plan', type: 'area', placeholder: 'Working diagnosis and clinical status', aliases: ['impression', 'diagnosis', 'diagnoses'] },
  { key: 'plan', label: 'Plan', group: 'Assessment & Plan', type: 'area', placeholder: 'Management plan for today', aliases: ['treatmentPlan', 'management'] },
  { key: 'medicationChanges', label: 'Medication changes', group: 'Assessment & Plan', type: 'area', placeholder: 'Started / stopped / dose changes', aliases: ['medications', 'meds', 'prescriptions'] },
  { key: 'diet', label: 'Diet', group: 'Assessment & Plan', type: 'text', quick: ['Regular', 'Soft', 'Diabetic', 'Renal', 'Liquid', 'NPO'] },
  { key: 'ivFluids', label: 'IV fluids', group: 'Assessment & Plan', type: 'text', quick: ['None', 'NS', 'RL', 'DNS', 'D5'], aliases: ['fluids'] },
  { key: 'nursingInstructions', label: 'Nursing instructions', group: 'Assessment & Plan', type: 'area', placeholder: 'Monitoring, positioning, precautions', aliases: ['nursing', 'nursingOrders'] },

  {
    key: 'disposition', label: 'Disposition', group: 'Disposition', type: 'choice',
    options: ['Continue', 'Step-down', 'Transfer', 'ICU', 'Discharge'], aliases: ['status']
  },
  { key: 'nextReview', label: 'Next review', group: 'Disposition', type: 'text', quick: ['Evening round', 'Tomorrow AM', 'In 4 hours', 'SOS'], aliases: ['followUp', 'review'] },
];

export function blankWardRound(): WardRound {
  return { ...(Object.fromEntries(WARD_ROUND_FIELDS.map(f => [f.key, ''])) as unknown as WardRoundText), VitalID: null, Vitals: [], VitalsAt: null };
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

/** Maps the scribe process() document onto ward-round fields. */
export function mapScribeDocument(doc: unknown): Partial<WardRoundText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<WardRoundText> = {};
  for (const f of WARD_ROUND_FIELDS) {
    const hit = [f.key, ...(f.aliases ?? [])].map(k => flat.get(k.toLowerCase())).find(Boolean)?.trim();
    if (!hit) continue;
    if (f.type === 'choice') {
      const opt = f.options?.find(o => o.toLowerCase() === hit.toLowerCase());
      if (opt) result[f.key] = opt;
    } else if (f.type === 'number') {
      const n = hit.replace(/,/g, '').match(/-?\d+(\.\d+)?/)?.[0];   // "1,500 ml" -> 1500
      if (n) result[f.key] = n;
    } else {
      result[f.key] = hit;
    }
  }
  return result;
}
