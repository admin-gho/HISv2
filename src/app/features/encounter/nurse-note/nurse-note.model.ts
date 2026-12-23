import { NoteVital } from '../vitals-menu/vitals-menu';
export type FieldSource = 'scribe' | 'manual';

/** Nursing shift note. Vital signs are recorded in gs-vitals-menu. */
export interface NurseNoteText {
  shift: string; generalCondition: string; consciousness: string; patientComplaints: string;
  pain: string; neuro: string; respiratory: string; cardiovascular: string; gastrointestinal: string; genitourinary: string; skin: string; mobility: string;
  linesDrains: string; woundCare: string;
  oralIntake: string; ivFluids: string; urineOutput: string; otherOutput: string; fluidBalance: string;
  medicationsGiven: string; nursingInterventions: string; procedures: string; patientResponse: string;
  fallRisk: string; pressureRisk: string; safetyMeasures: string;
  doctorInformed: string; familyCommunication: string; education: string; handover: string;
}
export type NurseNoteKey = keyof NurseNoteText;

export interface NurseNote extends NurseNoteText {
  VitalID: string | null;   // vitals saved with this note (from gs-vitals-menu)
  Vitals: NoteVital[];      // vitals shown in gs-vitals-menu at sign off (Key, Label, Unit, Previous, Current)
  VitalsAt: string | null;  // timestamp of those vitals
}

export interface NurseNoteField {
  key: NurseNoteKey;
  label: string;
  group: string;
  /** text / area / number = typed;  choice = one button;  multi = several buttons (saved comma separated) */
  type: 'text' | 'area' | 'number' | 'choice' | 'multi' | 'codes';
  /** half = half width (two side by side);  inline = text box and its quick picks on one row */
  layout?: 'half' | 'inline';
  compact?: boolean;        // 'choice': small buttons on one row
  placeholder?: string;
  suffix?: string;
  options?: string[];       // 'choice' / 'multi': the buttons
  quick?: string[];         // quick-pick suggestions shown under the field
  single?: boolean;         // quick pick replaces the text instead of adding to it
  aliases?: string[];       // other / older keys for this field (other scribe modes)
}

export interface NurseNoteGroup { name: string; icon: string; }

export const NURSE_NOTE_GROUPS: NurseNoteGroup[] = [
  { name: 'Shift', icon: 'schedule' },
  { name: 'Assessment', icon: 'monitor_heart' },
  { name: 'Lines, drains & wounds', icon: 'healing' },
  { name: 'Intake & output', icon: 'water_drop' },
  { name: 'Care given', icon: 'volunteer_activism' },
  { name: 'Safety', icon: 'shield' },
  { name: 'Communication & handover', icon: 'forum' },
];

/** Severity colour for condition and risk buttons (same colours as triage). */
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'minimal' | 'neutral';
export const SEVERITY: Record<string, Severity> = {
  'Critical': 'critical', 'Deteriorating': 'high', 'Stable': 'low', 'Improving': 'minimal',
  'High': 'high', 'Moderate': 'medium', 'Low': 'low',
};

/** Keys match Profiles/NurseNoteSchema.json in the Scribe API. */
export const NURSE_NOTE_FIELDS: NurseNoteField[] = [
  { key: 'shift', label: 'Shift', group: 'Shift', type: 'choice', compact: true, layout: 'half', options: ['Morning', 'Evening', 'Night'] },
  { key: 'consciousness', label: 'Consciousness (AVPU)', group: 'Shift', type: 'choice', compact: true, layout: 'half', options: ['Alert', 'Voice', 'Pain', 'Unresponsive'], aliases: ['avpu', 'levelOfConsciousness'] },
  { key: 'generalCondition', label: 'General condition', group: 'Shift', type: 'choice', options: ['Stable', 'Improving', 'Deteriorating', 'Critical'], aliases: ['condition', 'overallCondition'] },
  { key: 'patientComplaints', label: 'Patient complaints', group: 'Shift', type: 'area', placeholder: 'What the patient reported this shift', aliases: ['complaints', 'subjective'] },

  { key: 'pain', label: 'Pain', group: 'Assessment', type: 'text', placeholder: 'Score, site, relief after analgesia', quick: ['No pain'], single: true, layout: 'inline', aliases: ['painAssessment'] },
  { key: 'neuro', label: 'Neuro', group: 'Assessment', type: 'text', placeholder: 'Orientation, GCS, pupils, limb power', layout: 'half', aliases: ['neurological'] },
  { key: 'respiratory', label: 'Respiratory', group: 'Assessment', type: 'text', placeholder: 'Breathing, oxygen, cough, secretions', layout: 'half' },
  { key: 'cardiovascular', label: 'Cardiovascular', group: 'Assessment', type: 'text', placeholder: 'Pulse, rhythm, peripheral perfusion, oedema', layout: 'half', aliases: ['circulation', 'cvs'] },
  { key: 'gastrointestinal', label: 'Gastrointestinal / nutrition', group: 'Assessment', type: 'text', placeholder: 'Diet, nausea, bowels', layout: 'half', aliases: ['nutrition', 'gi'] },
  { key: 'genitourinary', label: 'Genitourinary', group: 'Assessment', type: 'text', placeholder: 'Voiding, catheter, urine colour', layout: 'half', aliases: ['urinary', 'gu'] },
  { key: 'skin', label: 'Skin / pressure areas', group: 'Assessment', type: 'text', placeholder: 'Pressure areas, rashes, integrity', layout: 'half', aliases: ['skinIntegrity'] },
  { key: 'mobility', label: 'Mobility', group: 'Assessment', type: 'choice', compact: true, options: ['Independent', 'With assistance', 'Bedbound'] },

  { key: 'linesDrains', label: 'Lines & drains', group: 'Lines, drains & wounds', type: 'area', placeholder: 'IV cannula site/date, catheter, drains, tubes — one per line', aliases: ['lines', 'devices'] },
  { key: 'woundCare', label: 'Wounds & dressings', group: 'Lines, drains & wounds', type: 'area', placeholder: 'Site, appearance, dressing done', aliases: ['wounds', 'dressings'] },

  { key: 'oralIntake', label: 'Oral intake', group: 'Intake & output', type: 'text', suffix: 'mL', layout: 'half', aliases: ['oral'] },
  { key: 'ivFluids', label: 'IV fluids', group: 'Intake & output', type: 'text', placeholder: 'Fluid, rate, volume given', layout: 'half', aliases: ['iv', 'intravenous'] },
  { key: 'urineOutput', label: 'Urine output', group: 'Intake & output', type: 'text', suffix: 'mL', layout: 'half', aliases: ['urine'] },
  { key: 'otherOutput', label: 'Other output', group: 'Intake & output', type: 'text', placeholder: 'Drain, vomit, stool', layout: 'half' },
  { key: 'fluidBalance', label: 'Fluid balance', group: 'Intake & output', type: 'text', placeholder: '+/- mL for the shift', aliases: ['balance'] },

  { key: 'medicationsGiven', label: 'Medications given', group: 'Care given', type: 'area', placeholder: 'Drug, dose, route, time — one per line', aliases: ['medications', 'medicationAdministration'] },
  { key: 'nursingInterventions', label: 'Nursing care', group: 'Care given', type: 'area', placeholder: 'One per line', aliases: ['interventions', 'nursingCare'],
    quick: ['Repositioned 2-hourly', 'Oral care', 'Bed bath', 'Wound dressing', 'Blood sugar monitored', 'Catheter care', 'Chest physiotherapy', 'Feeding assisted'] },
  { key: 'procedures', label: 'Samples & procedures', group: 'Care given', type: 'area', placeholder: 'Bloods sent, ECG, transfusion …', aliases: ['samples'] },
  { key: 'patientResponse', label: 'Response to care', group: 'Care given', type: 'area', placeholder: 'How the patient responded', aliases: ['response', 'evaluation'] },

  { key: 'fallRisk', label: 'Fall risk', group: 'Safety', type: 'choice', layout: 'half', options: ['Low', 'Moderate', 'High'] },
  { key: 'pressureRisk', label: 'Pressure injury risk', group: 'Safety', type: 'choice', layout: 'half', options: ['Low', 'Moderate', 'High'], aliases: ['pressureUlcerRisk', 'bradenRisk'] },
  { key: 'safetyMeasures', label: 'Safety measures', group: 'Safety', type: 'multi', aliases: ['precautions'],
    options: ['Bed rails up', 'Call bell in reach', 'Fall precautions', 'Isolation', 'Restraints', 'Seizure precautions', 'Aspiration precautions'] },

  { key: 'doctorInformed', label: 'Doctor informed', group: 'Communication & handover', type: 'area', placeholder: 'Who, when, about what, and the response', aliases: ['escalation', 'doctorNotified'] },
  { key: 'familyCommunication', label: 'Family communication', group: 'Communication & handover', type: 'area', aliases: ['family'] },
  { key: 'education', label: 'Patient education', group: 'Communication & handover', type: 'area', aliases: ['patientEducation'] },
  { key: 'handover', label: 'Handover / pending for next shift', group: 'Communication & handover', type: 'area', placeholder: 'Tasks, results awaited, things to watch — one per line', aliases: ['plan', 'pending', 'nextShift'] },
];

/** One code row (kept for the shared template; the nurse note has no code fields). */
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

export function blankNurseNote(): NurseNote {
  return { ...(Object.fromEntries(NURSE_NOTE_FIELDS.map(f => [f.key, ''])) as unknown as NurseNoteText), VitalID: null, Vitals: [], VitalsAt: null };
}

/** "Not documented" / empty → true */
const missing = (v: unknown) => v == null || /^\s*(not documented\.?)?\s*$/i.test(String(v));

/** Flattens any scribe JSON or saved note (nested, arrays, PascalCase) into lowercase key -> text. First key wins. */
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

/** Scribe / saved value → one of the options (case ignored; AVPU letters accepted). */
function toOption(f: NurseNoteField, hit: string): string | undefined {
  const low = hit.trim().toLowerCase();
  const opts = f.options ?? [];
  return opts.find(o => o.toLowerCase() === low)
    ?? (f.key === 'consciousness' ? opts.find(o => o[0].toLowerCase() === low) : undefined)   // "A" → Alert
    ?? (f.key === 'mobility' && /assist/.test(low) ? 'With assistance' : undefined);
}

/** Maps the scribe document (ScribeDataJson) or a saved note onto the fields. */
export function mapScribeDocument(doc: unknown): Partial<NurseNoteText> {
  const flat = new Map<string, string>();
  flatten(doc, flat);
  const result: Partial<NurseNoteText> = {};
  for (const f of NURSE_NOTE_FIELDS) {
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
