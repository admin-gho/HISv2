/** Shared bits for the leave screens. */
export const ROLES: Record<string, string> = { D: 'Doctor', N: 'Nurse', A: 'Admin', E: 'Ambulance', L: 'Lab', P: 'Pharmacy' };

export function roleLabel(v: any): string {
  const s = String(v ?? '').trim();
  return ROLES[s.toUpperCase()] ?? s;
}

/** Inclusive number of days between two dates (1 if only start). */
export function leaveDays(start: any, end: any): number | null {
  const a = new Date(start), b = end ? new Date(end) : a;
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  const d = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1;
  return d > 0 ? d : null;
}

export const STATUS_TEXT: Record<number, string> = { 0: 'Pending', 1: 'Approved', 2: 'Rejected' };
