// =====================================================================
//  Appointment list – types and helpers
//  Rows come from the database with these exact column names.
// =====================================================================

/** The 6 appointment statuses used in the database. */
export type ApptStatus = 'Confirmed' | 'Checked In' | 'In Consultation' | 'Completed' | 'Cancelled' | 'No Show';

export const APPT_STATUSES: ApptStatus[] = ['Confirmed', 'Checked In', 'In Consultation', 'Completed', 'Cancelled', 'No Show'];

/** Status chips above the list (in this order). */
export const STATUS_FILTERS: ('All' | ApptStatus)[] = ['All', 'Checked In', 'In Consultation', 'Confirmed', 'Completed', 'No Show', 'Cancelled'];

/** One appointment row, as it comes from the database. */
export interface Appt {
  Id: number | string;
  status: ApptStatus;
  timeLabel: string;      // AptTime, shown as-is
  name: string;
  ageSex: string;
  visitType: string;
  patientId: string;
  reason: string;
  time: string;           // added in code: 'HH:mm' (24h), only used for sorting
}

/** Appointment row: kept as-is, plus 'time' for sorting and a cleaned status. */
export function toAppt(row: any): Appt {
  return {
    ...row,
    time: toTime(row.timeLabel),
    status: toStatus(row.status),
  };
}

/** 'checked in' / 'CHECKED IN' -> 'Checked In'. Unknown or empty -> 'Confirmed'. */
export function toStatus(value: unknown): ApptStatus {
  const text = String(value ?? '').trim().toLowerCase();
  const found = APPT_STATUSES.find(s => s.toLowerCase() === text);
  return found ?? 'Confirmed';
}

/**
 * Any time text -> 'HH:mm' (24 hour), used to sort.
 * '9:30 AM' -> '09:30',  '2:00 PM' -> '14:00',  '14:05:00.0000000' -> '14:05'.  No time -> ''.
 */
export function toTime(value: unknown): string {
  const match = String(value ?? '').match(/(\d{1,2}):(\d{2})(?::\d{2})?(?:\.\d+)?\s*([ap]m)?/i);
  if (!match) return '';

  let hour = Number(match[1]);
  const minute = match[2];
  const ampm = (match[3] ?? '').toLowerCase();

  if (ampm === 'pm' && hour < 12) hour += 12;
  if (ampm === 'am' && hour === 12) hour = 0;

  return String(hour).padStart(2, '0') + ':' + minute;
}

/** Copy of the list sorted by time (rows without a time go last). */
export function sortByTime(list: Appt[]): Appt[] {
  return [...list].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}

/**
 * Patient to see next today: In Consultation -> Checked In -> next Confirmed from now -> any Confirmed.
 * nowTime = 'HH:mm'
 */
export function findNextUp(list: Appt[], nowTime: string): Appt | null {
  const sorted = sortByTime(list);

  const inRoom = sorted.find(a => a.status === 'In Consultation');
  if (inRoom) return inRoom;

  const checkedIn = sorted.find(a => a.status === 'Checked In');
  if (checkedIn) return checkedIn;

  const nextConfirmed = sorted.find(a => a.status === 'Confirmed' && a.time >= nowTime);
  if (nextConfirmed) return nextConfirmed;

  return sorted.find(a => a.status === 'Confirmed') ?? null;
}

/**
 * Finds the result set that has this column (case ignored).
 * Works with { Data: [[..],[..]] }, Data as a JSON string, or one set of rows. Returns [] if not found.
 */
export function findRows(result: any, column: string): any[] {
  let data = result?.Data ?? result;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { return []; }
  }
  if (!Array.isArray(data) || data.length === 0) return [];

  const sets: any[][] = Array.isArray(data[0]) ? data : [data];
  const wanted = column.toLowerCase();
  for (const set of sets) {
    if (!Array.isArray(set) || set.length === 0) continue;
    const columns = Object.keys(set[0] ?? {}).map(k => k.toLowerCase());
    if (columns.includes(wanted)) return set;
  }
  return [];
}

// ---------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Date -> 'MM/dd/yyyy' for the API. */
export function mdy(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + date.getFullYear();
}

/** Date -> 'HH:mm' (24 hour). */
export function hhmm(date: Date): string {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}
