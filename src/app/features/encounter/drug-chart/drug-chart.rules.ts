/** Pure helpers for the inpatient drug chart (no Angular). */

export type MedStatus = 'Active' | 'Stopped';
export type AdminStatus = 'Given' | 'Held' | 'Refused';
export type SlotState = 'given' | 'held' | 'refused' | 'due' | 'overdue' | 'missed' | 'upcoming' | 'stopped' | 'off';

/** ipdrugchart c10 1 → Data[0] */
export interface ChartMed {
  DrugChartId: number;
  DrugName: string;
  Dose: string;
  Route: string;
  Frequency: string;          // OD, BD, TDS, QID, Q6H, Q8H, HS, STAT, PRN …
  Times: string;              // "08:00,20:00" — overrides the frequency's default times
  StartDate: string;          // ISO
  Instructions: string;
  IsPRN: boolean | number;
  PrescribedBy: string;
  Status: MedStatus;
  StoppedAt: string | null;
  StoppedBy: string | null;
  StopReason: string | null;
  LastContinuedAt: string | null;
  LastContinuedBy: string | null;
}

/** ipdrugchart c10 1 → Data[1] (administrations on the selected day) */
export interface ChartAdmin {
  AdminId: number;
  DrugChartId: number;
  ScheduledTime: string;      // "08:00", "" for PRN / STAT
  Status: AdminStatus;
  AdministeredAt: string;     // ISO
  Dose: string;
  GivenBy: string;
  InstructedBy: string;
  Notes: string;
}

/** Default administration times per frequency. */
export const FREQ_TIMES: Record<string, string[]> = {
  OD: ['08:00'], ONCE: ['08:00'], MANE: ['08:00'],
  BD: ['08:00', '20:00'], BID: ['08:00', '20:00'],
  TDS: ['08:00', '14:00', '20:00'], TID: ['08:00', '14:00', '20:00'],
  QID: ['06:00', '12:00', '18:00', '22:00'],
  Q4H: ['02:00', '06:00', '10:00', '14:00', '18:00', '22:00'],
  Q6H: ['06:00', '12:00', '18:00', '00:00'],
  Q8H: ['06:00', '14:00', '22:00'],
  Q12H: ['08:00', '20:00'],
  HS: ['22:00'], NOCTE: ['22:00'],
  STAT: [], PRN: [], SOS: [],
};

export const FREQUENCIES = ['OD', 'BD', 'TDS', 'QID', 'Q4H', 'Q6H', 'Q8H', 'Q12H', 'HS', 'STAT', 'PRN'];
export const ROUTES = ['PO', 'IV', 'IM', 'SC', 'SL', 'Inhaled', 'Topical', 'PR', 'Nasal', 'Eye', 'Ear'];

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "8:0, 20:00" → ["08:00","20:00"]; invalid parts dropped, sorted, unique. */
export function parseTimes(text: string | null | undefined): string[] {
  const out = String(text ?? '').split(/[,;\s]+/).map(t => t.trim()).filter(t => HHMM.test(t))
    .map(t => { const [h, m] = t.split(':'); return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`; });
  return [...new Set(out)].sort();
}

export function isPrn(m: Pick<ChartMed, 'IsPRN' | 'Frequency'>): boolean {
  const f = String(m.Frequency ?? '').toUpperCase();
  return m.IsPRN === true || m.IsPRN === 1 || f === 'PRN' || f === 'SOS';
}

/** Scheduled times of a medication: custom Times, else the frequency's defaults. STAT/PRN → []. */
export function timesFor(m: Pick<ChartMed, 'Times' | 'Frequency' | 'IsPRN'>): string[] {
  if (isPrn(m)) return [];
  const custom = parseTimes(m.Times);
  if (custom.length) return custom;
  return [...(FREQ_TIMES[String(m.Frequency ?? '').toUpperCase()] ?? [])].sort();
}

/** "yyyy-MM-dd" for a local date. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Local Date for "yyyy-MM-dd" + "HH:mm". */
export function at(day: string, hhmm: string): Date {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = (hhmm || '00:00').split(':').map(Number);
  return new Date(y, mo - 1, d, h, mi, 0, 0);
}

export function parseDate(x: string | null | undefined): Date | null {
  if (!x) return null;
  const d = new Date(x);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Was the medication charted (started, not yet stopped) at this moment? */
export function activeAt(m: ChartMed, when: Date): boolean {
  const start = parseDate(m.StartDate);
  if (start && when < new Date(start.getFullYear(), start.getMonth(), start.getDate())) return false;
  const stop = m.Status === 'Stopped' ? parseDate(m.StoppedAt) : null;
  return !(stop && when >= stop);
}

/** State of one scheduled dose. Due = within 60 min either side; later = overdue (missed once the drug is stopped). */
export function slotState(m: ChartMed, day: string, time: string, admin: ChartAdmin | undefined, now: Date): SlotState {
  if (admin) return admin.Status === 'Given' ? 'given' : admin.Status === 'Held' ? 'held' : 'refused';
  const when = at(day, time);
  if (!activeAt(m, when)) {
    const start = parseDate(m.StartDate);
    return start && when < start ? 'off' : 'stopped';
  }
  const diff = (now.getTime() - when.getTime()) / 60000;
  if (diff > 60) return m.Status === 'Stopped' ? 'missed' : 'overdue';   // stopped later: not chased any more
  if (diff >= -60) return 'due';
  return 'upcoming';
}

/** Day number of therapy: start day = 1. */
export function therapyDay(m: ChartMed, day: string): number {
  const s = parseDate(m.StartDate);
  if (!s) return 0;
  const a = at(day, '12:00').getTime();
  const b = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 12).getTime();
  return Math.floor((a - b) / 86400000) + 1;
}

/** Has the medication been continued (reviewed) on this day? */
export function continuedOn(m: ChartMed, day: string): boolean {
  const c = parseDate(m.LastContinuedAt);
  return !!c && dayKey(c) === day;
}

/** Times offered as quick buttons in "Add medication". */
export const TIME_OPTIONS = ['00:00', '02:00', '04:00', '06:00', '07:00', '08:00', '09:00', '10:00', '12:00',
  '13:00', '14:00', '16:00', '18:00', '20:00', '21:00', '22:00'];

/** Instructions offered as quick buttons, grouped. */
export const INSTRUCTION_GROUPS: { title: string; items: string[] }[] = [
  { title: 'Food', items: ['Before food', 'After food', 'With food', 'Empty stomach', 'At bedtime'] },
  { title: 'Checks', items: ['Check BP before', 'Check pulse before', 'Check RBS before', 'Check SpO₂ before', 'Monitor for allergy'] },
  { title: 'IV / giving', items: ['Over 30 min', 'Slow IV push', 'Dilute in 100 mL NS', 'Test dose first', 'Do not crush', 'Shake well'] },
];

/** Default times of a frequency ("BD" → ["08:00", "20:00"]). */
export function defaultTimes(frequency: string): string[] {
  return [...(FREQ_TIMES[String(frequency ?? '').toUpperCase()] ?? [])].sort();
}

/** Doses per day a frequency implies (0 = no fixed count). */
export function dosesPerDay(frequency: string): number { return defaultTimes(frequency).length; }

/** ["08:00","20:00"] → "08:00, 20:00" */
export function joinTimes(list: string[]): string { return [...new Set(list)].sort().join(', '); }

/** "After food, check BP before; x" → ["After food","check BP before","x"] */
export function splitList(text: string | null | undefined): string[] {
  return String(text ?? '').split(/\s*[,;\n]\s*/).map(x => x.trim()).filter(x => x !== '');
}
