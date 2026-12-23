import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Emergency triage sections. Vital signs are recorded in gs-vitals-menu. */
export interface TriageText {
  chiefComplaint: string; arrivalMode: string; accompaniedBy: string;
  onset: string; history: string; painScore: string; gcs: string;
  redFlags: string; resourcesNeeded: string;
  allergies: string; medications: string; pregnancy: string; infectionScreen: string; fallRisk: string; safeguarding: string;
  interventions: string; interventionNotes: string;
  acuityLevel: string; acuityReason: string; area: string; doctorNotified: string; reassessIn: string; dispositionNotes: string;
}
export type TriageKey = keyof TriageText;

export interface TriageNote extends TriageText {
  VitalID: string | null;   // vitals saved with this triage (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface TriageField {
  key: TriageKey;
  label: string;
  group: string;
  /**
   * text / area / number = typed;  choice = one button;  multi = several buttons (saved comma separated);
   * reasons = text + search + common-complaint chips;  codes = code rows (not used in triage)
   */
  type: 'text' | 'area' | 'number' | 'choice' | 'multi' | 'reasons' | 'codes';
  /** half = half width (two side by side);  inline = text box and its quick picks on one row */
  layout?: 'half' | 'inline';
  compact?: boolean;        // 'choice': small buttons on one row
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice': one of these (shown as buttons)
  quick?: string[];         // quick-pick suggestions shown under the field
  single?: boolean;         // quick pick replaces the text instead of adding to it
  aliases?: string[];       // other / older keys for this field (older saved triage, other scribe modes)
}

export interface TriageGroup { name: string; icon: string; }

export const TRIAGE_GROUPS: TriageGroup[] = [
  { name: 'Arrival', icon: 'login' },
  { name: 'Presenting complaint', icon: 'history_edu' },
  { name: 'Red flags & resources', icon: 'warning' },
  { name: 'Screening', icon: 'fact_check' },
  { name: 'Interventions', icon: 'medical_services' },
  { name: 'Acuity & disposition', icon: 'emergency' },
];

/** Common emergency complaints shown as chips under the chief complaint (search covers the full list). */
export const TRIAGE_QUICK = ['Chest pain', 'Shortness of breath', 'Abdominal pain', 'Fever', 'Headache', 'Injury / fall',
  'Dizziness', 'Fainting', 'Vomiting', 'Bleeding'];

/** Severity colour for the Acuity (ESI) and Send to buttons. */
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'minimal' | 'neutral';
export const SEVERITY: Record<string, Severity> = {
  '1 – Resuscitation': 'critical', '2 – Emergent': 'high', '3 – Urgent': 'medium', '4 – Less urgent': 'low', '5 – Non-urgent': 'minimal',
  'Resuscitation': 'critical', 'Majors': 'high', 'Minors': 'low', 'Fast track': 'minimal', 'Waiting room': 'neutral',
};

/** Pain score buttons. */
export const PAIN_SCORES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

/** ESI levels (value saved = the option text). */
export const ESI_LEVELS = ['1 – Resuscitation', '2 – Emergent', '3 – Urgent', '4 – Less urgent', '5 – Non-urgent'];

/** Keys match Profiles/TriageSchema.json in the Scribe API. */
export const TRIAGE_FIELDS: TriageField[] = [
  { key: 'chiefComplaint', label: 'Chief complaint', group: 'Arrival', type: 'reasons', placeholder: 'Type, search or pick below', aliases: ['reasonForVisit', 'complaint'] },
  { key: 'arrivalMode', label: 'Arrived by', group: 'Arrival', type: 'choice', compact: true, options: ['Walk-in', 'Wheelchair', 'Ambulance', 'Police', 'Transfer'], aliases: ['mode'] },
  { key: 'accompaniedBy', label: 'Accompanied by', group: 'Arrival', type: 'text', layout: 'inline', quick: ['Alone', 'Family', 'Friend', 'Caregiver', 'Paramedic'], single: true },
  { key: 'history', label: 'History', group: 'Arrival', type: 'area', placeholder: 'Character, radiation, associated symptoms, what was given before arrival', aliases: ['historyOfPresentIllness', 'presentingHistory', 'hpi'] },
  { key: 'painScore', label: 'Pain score (0–10)', group: 'Arrival', type: 'choice', compact: true, options: PAIN_SCORES, aliases: ['pain'] },

  { key: 'onset', label: 'Onset', group: 'Presenting complaint', type: 'text', placeholder: 'When it started, sudden or gradual' },
  { key: 'gcs', label: 'GCS', group: 'Presenting complaint', type: 'text', placeholder: 'E4 V5 M6 = 15', aliases: ['glasgowComaScale'] },

  { key: 'redFlags', label: 'Red flags', group: 'Red flags & resources', type: 'area', placeholder: 'One per line',
    quick: ['Airway compromise', 'Severe respiratory distress', 'Unresponsive / GCS ≤ 8', 'Signs of shock', 'Active seizure', 'Anaphylaxis',
      'Chest pain (possible cardiac)', 'Stroke symptoms (FAST)', 'New confusion', 'Severe bleeding', 'Sepsis suspected',
      'Suicidal / risk of harm', 'Pregnancy with bleeding or pain', 'Major trauma mechanism'] },
  { key: 'resourcesNeeded', label: 'Resources expected', group: 'Red flags & resources', type: 'multi',
    options: ['Labs', 'ECG', 'Imaging', 'IV fluids', 'IV medication', 'Specialist consult', 'Procedure'], aliases: ['resources'] },

  { key: 'allergies', label: 'Allergies', group: 'Screening', type: 'text', quick: ['No known drug allergies'], single: true },
  { key: 'medications', label: 'Current medications', group: 'Screening', type: 'area', placeholder: 'One per line', aliases: ['currentMedications'] },
  { key: 'pregnancy', label: 'Pregnancy', group: 'Screening', type: 'text', layout: 'inline', quick: ['Not applicable', 'Not pregnant', 'Pregnant', 'Unknown'], single: true },
  { key: 'infectionScreen', label: 'Infection screen', group: 'Screening', type: 'text', placeholder: 'Fever, cough, rash, recent travel', quick: ['No fever, cough or recent travel'], single: true, aliases: ['infection'] },
  { key: 'fallRisk', label: 'Fall risk', group: 'Screening', type: 'choice', options: ['Low', 'Moderate', 'High'] },
  { key: 'safeguarding', label: 'Safeguarding', group: 'Screening', type: 'text', quick: ['No concerns'], single: true },

  { key: 'interventions', label: 'Interventions at triage', group: 'Interventions', type: 'area', placeholder: 'One per line',
    quick: ['ECG within 10 min', 'Glucose check', 'IV access', 'Analgesia', 'Oxygen', 'Cardiac monitor', 'Isolation'] },
  { key: 'interventionNotes', label: 'Notes', group: 'Interventions', type: 'area', placeholder: 'Times, results, who was informed' },

  { key: 'acuityLevel', label: 'Acuity (ESI)', group: 'Acuity & disposition', type: 'choice', layout: 'half', options: ESI_LEVELS, aliases: ['esi', 'esiLevel', 'level', 'acuity'] },
  { key: 'area', label: 'Send to', group: 'Acuity & disposition', type: 'choice', layout: 'half', options: ['Resuscitation', 'Majors', 'Minors', 'Fast track', 'Waiting room'] },
  { key: 'acuityReason', label: 'Reason / override reason', group: 'Acuity & disposition', type: 'area', aliases: ['overrideReason'] },
  { key: 'doctorNotified', label: 'Doctor notified', group: 'Acuity & disposition', type: 'choice', options: ['Yes', 'No'] },
  { key: 'reassessIn', label: 'Reassess in', group: 'Acuity & disposition', type: 'text', quick: ['15 min', '30 min', '60 min', '2 h'], single: true, aliases: ['reassessMin'] },
  { key: 'dispositionNotes', label: 'Disposition notes', group: 'Acuity & disposition', type: 'area', aliases: ['notes'] },
];

/** One code row (kept for the shared template; triage has no code fields). */
export interface CodeRow { code: string; description: string; }

export function parseCodes(text: string): CodeRow[] {
  if (!text) return [];
  return text.split('\n').map(line => {
    const tab = line.indexOf('\t');
    if (tab >= 0) return { code: line.slice(0, tab), description: line.slice(tab + 1) };
    const t = line.trim(), sp = t.search(/\s/);
    return sp < 0 ? { code: t, description: '' } : { code: t.slice(0, sp), description: t.slice(sp + 1).trim() };
  });
}

export function formatCodes(rows: CodeRow[]): string {
  return rows.map(r => `${r.code}\t${r.description}`).join('\n');
}

export function blankTriage(): TriageNote {
  return { ...(Object.fromEntries(TRIAGE_FIELDS.map(f => [f.key, ''])) as unknown as TriageText), VitalID: null, Vitals: [], VitalsAt: null };
}

/** "Not documented" / empty → true */
const missing = (v: unknown) => v == null || /^\s*(not documented\.?)?\s*$/i.test(String(v));

/** Flattens any scribe JSON or saved triage (nested, arrays, PascalCase) into lowercase key -> text. First key wins. */
function flatten(node: unknown, out: Map<string, string>): void {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    const key = k.toLowerCase();
    if (missing(v)) continue;
    if (typeof v !== 'object') {
      if (!out.has(key)) out.set(key, String(v));
    } else if (Array.isArray(v)) {
      const lines = v.map(i => (i && typeof i === 'object')
        ? Object.values(i).filter(x => x != null && typeof x !== 'object' && String(x) !== '').join(' ')
        : String(i)).filter(x => x && !missing(x));
      if (lines.length && !out.has(key)) out.set(key, lines.join('\n'));
      v.forEach(i => flatten(i, out));
    } else {
      flatten(v, out);
    }
  }
}

/** Scribe / saved value → one of the options: exact text, ESI number ("2" → "2 – Emergent"), or true/false → Yes/No. */
function toOption(f: TriageField, hit: string): string | undefined {
  const low = hit.trim().toLowerCase();
  const opts = f.options ?? [];
  return opts.find(o => o.toLowerCase() === low)
    ?? opts.find(o => /^\d/.test(o) && o.match(/^\d+/)?.[0] === low.match(/^\d+/)?.[0])   // "2" → "2 – Emergent", "7/10" → "7"
    ?? (low === 'true' ? opts.find(o => o === 'Yes') : low === 'false' ? opts.find(o => o === 'No') : undefined);
}

/** Maps the scribe document (ScribeDataJson) or a saved triage onto the fields. */
export function mapScribeDocument(doc: unknown): Partial<TriageText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<TriageText> = {};
  for (const f of TRIAGE_FIELDS) {
    const hit = [f.key, ...(f.aliases ?? [])].map(k => flat.get(k.toLowerCase())).find(Boolean)?.trim();
    if (!hit) continue;
    if (f.type === 'choice') {
      const opt = toOption(f, hit);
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
