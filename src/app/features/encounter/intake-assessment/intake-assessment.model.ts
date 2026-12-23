import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Nursing intake assessment sections. Vitals (incl. pain score, height, weight) are recorded in gs-vitals-menu. */
export interface IntakeAssessmentText {
  reasonForVisit: string; arrivalMode: string; accompaniedBy: string;
  presentingHistory: string; pastMedicalHistory: string; pastSurgicalHistory: string; currentMedications: string; allergies: string;
  painLocation: string; painDescription: string;
  mobility: string; fallRisk: string; skinIntegrity: string; devices: string;
  diet: string; appetite: string; elimination: string;
  mentalStatus: string; communication: string; socialHistory: string; patientConcerns: string;
  nursingAssessment: string; nursingPlan: string; education: string; referrals: string;
}
export type IntakeAssessmentKey = keyof IntakeAssessmentText;

export interface IntakeAssessment extends IntakeAssessmentText {
  VitalID: string | null;   // vitals recorded at intake (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface IntakeAssessmentField {
  key: IntakeAssessmentKey;
  label: string;
  group: string;
  type: 'text' | 'area' | 'number' | 'choice' | 'reasons';   // reasons: text + search + common-reason chips
  compact?: boolean;        // 'choice': small chips on one row
  synonyms?: Record<string, string>;   // 'choice': scribe word → option (e.g. daughter → Child)
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  aliases?: string[];       // other keys the scribe document may use for this field
}

export interface IntakeAssessmentGroup { name: string; icon: string; }

export const INTAKE_ASSESSMENT_GROUPS: IntakeAssessmentGroup[] = [
  { name: 'Arrival', icon: 'login' },
  { name: 'History', icon: 'history_edu' },
  { name: 'Pain', icon: 'healing' },
  { name: 'Function & safety', icon: 'accessible' },
  { name: 'Nutrition & elimination', icon: 'restaurant' },
  { name: 'Psychosocial', icon: 'psychology' },
  { name: 'Nursing plan', icon: 'assignment' },
];

/** Keys match Profiles/IntakeAssessmentSchema.json in the Scribe API. */
export const INTAKE_ASSESSMENT_FIELDS: IntakeAssessmentField[] = [
  { key: 'reasonForVisit', label: 'Reason for visit', group: 'Arrival', type: 'reasons', placeholder: 'Type, search or pick below', aliases: ['chiefComplaint', 'presentingComplaint', 'reason'] },
  { key: 'arrivalMode', label: 'Arrived by', group: 'Arrival', type: 'choice', compact: true, options: ['Walk-in', 'Wheelchair', 'Stretcher', 'Ambulance'], aliases: ['modeOfArrival'] },
  { key: 'accompaniedBy', label: 'Accompanied by', group: 'Arrival', type: 'choice', compact: true,
    options: ['Alone', 'Spouse', 'Parent', 'Child', 'Relative', 'Friend', 'Caregiver', 'Staff'], aliases: ['informant'],
    synonyms: { self: 'Alone', none: 'Alone', wife: 'Spouse', husband: 'Spouse', partner: 'Spouse', mother: 'Parent', father: 'Parent',
      daughter: 'Child', son: 'Child', sister: 'Relative', brother: 'Relative', family: 'Relative', aunt: 'Relative', uncle: 'Relative',
      neighbour: 'Friend', neighbor: 'Friend', nurse: 'Staff', paramedic: 'Staff', ambulance: 'Staff', carer: 'Caregiver' } },

  { key: 'presentingHistory', label: 'History of presenting complaint', group: 'History', type: 'area', placeholder: 'Onset, duration, what makes it better or worse', aliases: ['historyOfPresentIllness', 'hpi'] },
  { key: 'pastMedicalHistory', label: 'Past medical history', group: 'History', type: 'area', placeholder: 'Known conditions, one per line' },
  { key: 'pastSurgicalHistory', label: 'Past surgical history', group: 'History', type: 'area', aliases: ['surgicalHistory'] },
  { key: 'currentMedications', label: 'Current medications', group: 'History', type: 'area', placeholder: 'Drug, dose, frequency — one per line', aliases: ['medications', 'meds'] },
  { key: 'allergies', label: 'Allergies', group: 'History', type: 'area', placeholder: 'Allergen and reaction — one per line, or "No known allergies"' },

  { key: 'painLocation', label: 'Pain location', group: 'Pain', type: 'text', placeholder: 'Where it hurts (score is in Vitals)', aliases: ['painSite'] },
  { key: 'painDescription', label: 'Pain description', group: 'Pain', type: 'area', placeholder: 'Character, onset, duration, relief', aliases: ['painCharacter', 'pain'] },

  { key: 'mobility', label: 'Mobility', group: 'Function & safety', type: 'choice', options: ['Independent', 'Needs assistance', 'Walker / cane', 'Wheelchair', 'Bed-bound'], aliases: ['functionalStatus'] },
  { key: 'fallRisk', label: 'Fall risk', group: 'Function & safety', type: 'choice', options: ['Low', 'Moderate', 'High'] },
  { key: 'skinIntegrity', label: 'Skin integrity', group: 'Function & safety', type: 'area', placeholder: 'Wounds, pressure areas, rashes, bruising', aliases: ['skin', 'wounds'] },
  { key: 'devices', label: 'Lines & devices', group: 'Function & safety', type: 'text', placeholder: 'IV line, catheter, pacemaker, hearing aid…', aliases: ['lines', 'implants'] },

  { key: 'diet', label: 'Diet', group: 'Nutrition & elimination', type: 'text', quick: ['Regular', 'Diabetic', 'Soft', 'Low salt', 'NPO'] },
  { key: 'appetite', label: 'Appetite', group: 'Nutrition & elimination', type: 'choice', options: ['Good', 'Fair', 'Poor'] },
  { key: 'elimination', label: 'Bladder & bowel', group: 'Nutrition & elimination', type: 'area', placeholder: 'Urine, bowel habits, continence', aliases: ['bowelBladder', 'continence'] },

  { key: 'mentalStatus', label: 'Mental status', group: 'Psychosocial', type: 'text', quick: ['Alert & oriented', 'Confused', 'Drowsy', 'Anxious'], aliases: ['orientation', 'consciousness'] },
  { key: 'communication', label: 'Communication', group: 'Psychosocial', type: 'text', quick: ['No barriers', 'Interpreter needed', 'Hearing impaired', 'Speech impaired'], aliases: ['language'] },
  { key: 'socialHistory', label: 'Social history', group: 'Psychosocial', type: 'area', placeholder: 'Lives with, support at home, tobacco, alcohol', aliases: ['social', 'livingSituation'] },
  { key: 'patientConcerns', label: 'Patient / family concerns', group: 'Psychosocial', type: 'area', placeholder: 'Worries, preferences, cultural or religious needs', aliases: ['concerns'] },

  { key: 'nursingAssessment', label: 'Nursing assessment', group: 'Nursing plan', type: 'area', placeholder: 'Nursing impression and problems identified', aliases: ['assessment', 'nursingDiagnosis'] },
  { key: 'nursingPlan', label: 'Nursing plan', group: 'Nursing plan', type: 'area', placeholder: 'Interventions and monitoring', aliases: ['plan', 'interventions'] },
  { key: 'education', label: 'Education given', group: 'Nursing plan', type: 'area', placeholder: 'What was explained to the patient / family', aliases: ['patientEducation', 'instructions'] },
  { key: 'referrals', label: 'Referrals', group: 'Nursing plan', type: 'text', quick: ['Doctor', 'Dietitian', 'Physiotherapy', 'Social work', 'Wound care'] },
];

export function blankIntakeAssessment(): IntakeAssessment {
  return { ...(Object.fromEntries(INTAKE_ASSESSMENT_FIELDS.map(f => [f.key, ''])) as unknown as IntakeAssessmentText), VitalID: null, Vitals: [], VitalsAt: null };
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

/** Maps the scribe document (ScribeDataJson) or a saved assessment onto the fields. */
export function mapScribeDocument(doc: unknown): Partial<IntakeAssessmentText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<IntakeAssessmentText> = {};
  for (const f of INTAKE_ASSESSMENT_FIELDS) {
    const hit = [f.key, ...(f.aliases ?? [])].map(k => flat.get(k.toLowerCase())).find(Boolean)?.trim();
    if (!hit) continue;
    if (f.type === 'choice') {
      const low = hit.toLowerCase();
      const opt = f.options?.find(o => o.toLowerCase() === low)
        ?? Object.entries(f.synonyms ?? {}).find(([word]) => new RegExp(`\\b${word}\\b`).test(low))?.[1];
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
