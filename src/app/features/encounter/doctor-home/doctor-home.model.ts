// =====================================================================
//  Doctor Home – data types and small helper functions
//  The SQL queries return columns with these exact names (see README.txt).
// =====================================================================

// Appointment types and helpers live in the list component; re-exported here.
export type { Appt, ApptStatus } from '../appt-list/appt-list.model';
export { APPT_STATUSES, STATUS_FILTERS, toAppt, toStatus, toTime, sortByTime, findNextUp, findRows } from '../appt-list/appt-list.model';

// Lab type lives in the lab list component; re-exported here.
export type { LabItem } from '../lab-list/lab-list';
export { toLab } from '../lab-list/lab-list';

/** Stats row for the tiles: opd, prvapts, ips, prvips. */
export type DayStats = Record<string, any>;

/** One cell in the calendar. */
export interface CalDay {
  date: Date;
  day: number;
  inMonth: boolean;
  today: boolean;
  weekend: boolean;
  count: number;
}

// ---------------------------------------------------------------------
// Database row -> object used by the page
// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------

/** Date with the time set to 00:00. */
export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** 1st day of the month of the given date. */
export function firstDayOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Same calendar day? (time ignored) */
export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Key for a day, used in the month count map: '2026-12-5'. */
export function dayKey(date: Date): string {
  return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate();
}

/** Date -> 'MM/dd/yyyy' for the API. */
export function mdy(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return mm + '/' + dd + '/' + date.getFullYear();
}

/** 'MM/dd/yyyy' (or 'M/d/yyyy') -> Date. Wrong text -> null. */
export function parseMdy(value: unknown): Date | null {
  const match = String(value ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return null;

  const month = Number(match[1]) - 1;
  const date = new Date(Number(match[3]), month, Number(match[2]));
  return date.getMonth() === month ? date : null;   // stops 02/30 becoming March 2
}

/** Date -> 'HH:mm' (24 hour). */
export function hhmm(date: Date): string {
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

/** Text or number -> number. Empty / not a number -> null. */
export function num(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
