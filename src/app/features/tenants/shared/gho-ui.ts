/** Small helpers shared by the tenants screens. */
export type Row = Record<string, any>;

/** "EmployeeName" / "employee_name" → "Employee name" */
export function colLabel(k: string): string {
  const s = String(k ?? '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Status text → pill colour. */
export function tone(v: any): 'green' | 'amber' | 'red' | 'blue' | 'grey' {
  const s = String(v ?? '').toLowerCase().trim();
  if (/reject|cancel|inactive|disabled|terminated|resigned|expired|denied|^0$|false/.test(s)) return 'red';
  if (/approv|active|complete|enabled|present|^1$|true|yes/.test(s)) return 'green';
  if (/pending|leave|progress|wait|review|probation/.test(s)) return 'amber';
  if (/^$|unknown|none/.test(s)) return 'grey';
  return 'blue';
}

export function initials(v: any): string {
  return String(v ?? '').replace(/^(dr|mr|mrs|ms|miss)\.?\s+/i, '').trim().split(/\s+/).filter(Boolean)
    .slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
}

/** First column whose name matches (optionally not matching `not`). */
export function findKey(row: Row | undefined, re: RegExp, not?: RegExp): string | null {
  return Object.keys(row ?? {}).find(k => re.test(k) && !(not && not.test(k))) ?? null;
}

/** Id column of a row (ID / xxxID); falls back to the first column. */
export function idOf(row: Row): string {
  const k = findKey(row, /^id$/i) ?? findKey(row, /id$/i, /patient|tenant|dept|designation|desig/i) ?? Object.keys(row)[0];
  return String(row[k] ?? '');
}

export function toDate(v: any): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function mmddyyyy(d: Date): string {
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
}
