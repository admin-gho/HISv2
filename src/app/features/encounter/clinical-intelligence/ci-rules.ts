/**
 * Clinical intelligence — pure analysis functions (no Angular), easy to unit-test.
 * Rule-based checks on recorded values against reference ranges. They support, never replace,
 * clinical judgement; every insight says what it is based on.
 */
import ranges from '../vitals-menu/vital-ranges.json';

// ======================================================================
// Types
// ======================================================================
export type Level = 'critical' | 'high' | 'low' | 'normal' | 'none';
export type Severity = 'critical' | 'warn' | 'info' | 'good';
export type Trend = 'up' | 'down' | 'flat' | 'none';
export type Section = 'vitals' | 'labs' | 'history';

export interface VitalDef {
  Key: string; Label: string; Icon: string; Unit: string;
  Low: number | null; High: number | null; Min: number; Max: number; Step: number;
}
export const VITAL_DEFS = ranges as VitalDef[];

/** One vitals record (one save of the vitals menu). */
export interface VitalsReading { at: Date | null; by: string; values: Record<string, number | null>; bmi: number | null; }

/** Critical limits (outside = critical, not just high/low). */
export const VITAL_CRITICAL: Record<string, { low?: number; high?: number }> = {
  Systolic: { low: 80, high: 180 },
  Diastolic: { low: 40, high: 120 },
  HeartRate: { low: 40, high: 130 },
  RespiratoryRate: { low: 8, high: 30 },
  BodyTemperature: { low: 95, high: 103 },
  OxygenSaturation: { low: 90 },
  BloodGlucose: { low: 54, high: 300 },
  PainScore: { high: 7 },
};

export interface VitalSeries {
  key: string; def: VitalDef;
  points: { at: Date | null; v: number }[];     // oldest → newest
  latest: number | null; previous: number | null; level: Level; trend: Trend; change: number | null;
  outOfRange: number;                            // readings outside the normal range
}

export interface LabRow {
  panel: string; name: string; value: number | null; text: string; unit: string;
  low: number | null; high: number | null; range: string; flag: string; at: Date | null; orderId: string;
}
export interface LabSeries {
  key: string; orderId: string; panel: string; name: string; unit: string; range: string; low: number | null; high: number | null;
  points: { at: Date | null; v: number | null; text: string; level: Level }[];   // oldest → newest
  latest: LabSeries['points'][number]; previous: LabSeries['points'][number] | null;
  level: Level; trend: Trend; change: number | null; direction: 'worse' | 'better' | 'same' | 'none';
}

export interface HistoryItem { category: string; item: string; detail: string; since: string; status: string; }
export interface EncounterItem { id: string; type: string; at: Date | null; doctor: string; done: boolean; }

export interface Insight { severity: Severity; section: Section; icon: string; title: string; detail: string; key?: string; }

// ======================================================================
// Helpers
// ======================================================================
export function num(v: any): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[^\d.+-]/g, ''));
  return isFinite(n) ? n : null;
}

/** SQL UTC time without zone → local; Date stays; bad → null. */
export function toDate(v: any): Date | null {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const s = String(v);
  const iso = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && !/([zZ]|[+-]\d{2}:?\d{2})$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

export function round(v: number, step = 0.1): number {
  const p = step >= 1 ? 0 : String(step).split('.')[1]?.length ?? 1;
  return Number(v.toFixed(p));
}

function byTime<T extends { at: Date | null }>(a: T, b: T) { return (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0); }

/** Trend of the newest value vs the average of up to 3 earlier values (±5% = flat). */
export function trendOf(values: number[]): { trend: Trend; change: number | null } {
  if (values.length < 2) return { trend: 'none', change: null };
  const last = values[values.length - 1], prev = values.slice(-4, -1);
  const avg = prev.reduce((s, v) => s + v, 0) / prev.length;
  const change = last - values[values.length - 2];
  if (!avg) return { trend: last > 0 ? 'up' : 'flat', change };
  const pct = (last - avg) / Math.abs(avg);
  return { trend: pct > 0.05 ? 'up' : pct < -0.05 ? 'down' : 'flat', change };
}

// ======================================================================
// Vitals
// ======================================================================
export function vitalLevel(key: string, v: number | null): Level {
  if (v === null) return 'none';
  const d = VITAL_DEFS.find(x => x.Key === key), c = VITAL_CRITICAL[key];
  if (c && ((c.low !== undefined && v < c.low) || (c.high !== undefined && v >= c.high))) return 'critical';
  if (!d) return 'normal';
  if (d.Low !== null && v < d.Low) return 'low';
  if (d.High !== null && v > d.High) return 'high';
  return 'normal';
}

/** Vitals menu row → reading. Accepts the saved JSON (string or object) or flat columns. */
export function readingFromRow(row: any, toJson?: (r: any) => any): VitalsReading {
  let d: any = null;
  if (toJson) { try { d = toJson(row); } catch { d = null; } }
  if (!d || !Array.isArray(d?.Vitals)) {
    const s = Object.values(row ?? {}).find(v => typeof v === 'string' && v.includes('"Vitals"')) as string | undefined;
    if (s) { try { d = JSON.parse(s); } catch { d = null; } }
  }
  const values: Record<string, number | null> = {};
  for (const def of VITAL_DEFS) {
    const fromJson = Array.isArray(d?.Vitals) ? d.Vitals.find((x: any) => x?.Key === def.Key)?.Value : undefined;
    values[def.Key] = num(fromJson ?? row?.[def.Key]);
  }
  return {
    at: toDate(d?.RecordedAt ?? row?.RecordedAt ?? row?.CreatedDate ?? row?.createdtime),
    by: String(d?.RecordedBy || row?.RecordedBy || row?.UserName || ''),
    values,
    bmi: num(d?.Bmi ?? row?.Bmi),
  };
}

export function vitalSeries(readings: VitalsReading[]): VitalSeries[] {
  const sorted = [...readings].sort(byTime);
  return VITAL_DEFS.map(def => {
    const points = sorted.filter(r => r.values[def.Key] !== null).map(r => ({ at: r.at, v: r.values[def.Key] as number }));
    const vals = points.map(p => p.v);
    const latest = vals.length ? vals[vals.length - 1] : null;
    const { trend, change } = trendOf(vals);
    return {
      key: def.Key, def, points, latest, previous: vals.length > 1 ? vals[vals.length - 2] : null,
      level: vitalLevel(def.Key, latest), trend, change,
      outOfRange: vals.filter(v => vitalLevel(def.Key, v) !== 'normal').length,
    };
  }).filter(s => s.points.length);
}

/** Values worked out from the latest reading: MAP, pulse pressure, shock index, BMI. */
export interface Derived { label: string; value: string; note: string; level: Level; }
export function derived(latest: VitalsReading | null): Derived[] {
  if (!latest) return [];
  const v = latest.values, out: Derived[] = [];
  const sys = v['Systolic'], dia = v['Diastolic'], hr = v['HeartRate'];
  if (sys !== null && dia !== null) {
    const map = Math.round((sys + 2 * dia) / 3);
    out.push({ label: 'Mean arterial pressure', value: `${map} mmHg`, note: 'normal 70–100', level: map < 65 ? 'critical' : map < 70 ? 'low' : map > 110 ? 'high' : 'normal' });
    const pp = sys - dia;
    out.push({ label: 'Pulse pressure', value: `${pp} mmHg`, note: 'normal 30–60', level: pp < 25 ? 'low' : pp > 60 ? 'high' : 'normal' });
  }
  if (sys && hr !== null) {
    const si = round(hr / sys, 0.01);
    out.push({ label: 'Shock index', value: String(si), note: 'HR ÷ systolic, normal 0.5–0.7', level: si >= 1 ? 'critical' : si > 0.9 ? 'high' : 'normal' });
  }
  const bmi = latest.bmi ?? (v['Weight'] && v['Height'] ? round(v['Weight']! / Math.pow(v['Height']! / 100, 2), 0.1) : null);
  if (bmi) {
    const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy weight' : bmi < 30 ? 'Overweight' : 'Obesity';
    out.push({ label: 'BMI', value: String(round(bmi, 0.1)), note: cat, level: bmi < 18.5 ? 'low' : bmi >= 30 ? 'high' : bmi >= 25 ? 'high' : 'normal' });
  }
  return out;
}

// ======================================================================
// Labs
// ======================================================================
/** "13.0 - 17.0", "13–17", "< 200", "> 40", "≤5.6" → low / high. */
export function parseRange(text: any): { low: number | null; high: number | null } {
  const s = String(text ?? '').replace(/,/g, '').trim();
  let m = s.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (m) return { low: Number(m[1]), high: Number(m[2]) };
  m = s.match(/^(?:<|≤|<=|up to)\s*(-?\d+(?:\.\d+)?)/i);
  if (m) return { low: null, high: Number(m[1]) };
  m = s.match(/^(?:>|≥|>=)\s*(-?\d+(?:\.\d+)?)/i);
  if (m) return { low: Number(m[1]), high: null };
  return { low: null, high: null };
}

/** DB flag first (H, L, HH, LL, A, C, Critical, Abnormal …), else value vs range. */
export function labLevel(value: number | null, low: number | null, high: number | null, flag = '', text = ''): Level {
  const f = String(flag ?? '').trim().toUpperCase();
  if (/^(HH|LL|C|CRIT|CRITICAL|PANIC)/.test(f) || /critical|panic/i.test(f)) return 'critical';
  if (/^(H|HIGH|\+|>)/.test(f)) return 'high';
  if (/^(L|LOW|-|<)/.test(f)) return 'low';
  if (/^(A|ABN|ABNORMAL|POS|POSITIVE|DETECTED|REACTIVE)/.test(f)) return 'high';
  if (/^(N|NORMAL|NEG|NEGATIVE)/.test(f)) return 'normal';
  if (value === null) return /positive|reactive|detected/i.test(text) && !/not\s+detected|non.?reactive/i.test(text) ? 'high' : (text ? 'normal' : 'none');
  // critical comes only from the lab's own flag (critical limits differ per test)
  if (high !== null && value > high) return 'high';
  if (low !== null && value < low) return 'low';
  return low === null && high === null ? 'none' : 'normal';
}

export function labFromRow(r: any): LabRow {
  const pick = (re: RegExp) => { const k = Object.keys(r ?? {}).find(k => re.test(k)); return k ? r[k] : undefined; };
  const rangeText = String(pick(/^(ref(erence)?\s*_?range|range|normal\s*range|biological)/i) ?? '');
  const parsed = parseRange(rangeText);
  const low = num(pick(/^(ref)?\s*_?low$|^min$|^lower/i)) ?? parsed.low;
  const high = num(pick(/^(ref)?\s*_?high$|^max$|^upper/i)) ?? parsed.high;
  const raw = pick(/^(value|result|resultvalue|result\s*value)$/i);
  const value = num(raw);
  const text = String(raw ?? '');
  return {
    panel: String(pick(/^(test\s*_?name|panel|test|service\s*type|investigation)$/i) ?? 'Lab test'),
    name: String(pick(/^(parameter|component|analyte|parameter\s*name|item|attribute)$/i) ?? pick(/^(test\s*_?name|test)$/i) ?? 'Result'),
    value: /^\s*[<>]/.test(text) ? null : value, text, unit: String(pick(/^unit/i) ?? ''),
    low, high, range: rangeText || (low !== null && high !== null ? `${low} – ${high}` : high !== null ? `< ${high}` : low !== null ? `> ${low}` : ''),
    flag: String(pick(/^(flag|abnormal\s*_?flag|status\s*flag|interpretation)$/i) ?? ''),
    at: toDate(pick(/^(result\s*_?date|resulted\s*_?at|report\s*_?date|date|collected|order\s*_?date)$/i)),
    orderId: String(pick(/^(order\s*_?id|lab\s*_?order\s*_?id|orderid|id)$/i) ?? ''),
  };
}

export function labSeries(rows: LabRow[]): LabSeries[] {
  const map = new Map<string, LabRow[]>();
  for (const r of rows) { const k = `${r.panel}|${r.name}`.toLowerCase(); (map.get(k) ?? map.set(k, []).get(k)!).push(r); }
  const out: LabSeries[] = [];
  for (const [key, list] of map) {
    list.sort(byTime);
    const last = list[list.length - 1];
    const points = list.map(r => ({ at: r.at, v: r.value, text: r.text, level: labLevel(r.value, r.low ?? last.low, r.high ?? last.high, r.flag, r.text) }));
    const nums = points.map(p => p.v).filter((v): v is number => v !== null);
    const { trend, change } = trendOf(nums);
    const latest = points[points.length - 1], previous = points.length > 1 ? points[points.length - 2] : null;
    out.push({
      key, orderId: last.orderId, panel: last.panel, name: last.name, unit: last.unit, range: last.range, low: last.low, high: last.high,
      points, latest, previous, level: latest.level, trend, change,
      direction: labDirection(previous?.v ?? null, latest.v, last.low, last.high),
    });
  }
  const rank: Record<Level, number> = { critical: 0, high: 1, low: 1, normal: 2, none: 3 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || a.panel.localeCompare(b.panel) || a.name.localeCompare(b.name));
}

/** Moving towards (better) or away from (worse) the reference range. */
export function labDirection(prev: number | null, now: number | null, low: number | null, high: number | null): LabSeries['direction'] {
  if (prev === null || now === null || (low === null && high === null)) return 'none';
  const dist = (v: number) => (high !== null && v > high ? v - high : low !== null && v < low ? low - v : 0);
  const a = dist(prev), b = dist(now);
  if (Math.abs(a - b) < 1e-9) return 'same';
  return b < a ? 'better' : 'worse';
}

// ======================================================================
// History
// ======================================================================
export function historyFromRow(r: any): HistoryItem {
  const pick = (re: RegExp) => { const k = Object.keys(r ?? {}).find(k => re.test(k)); return k ? String(r[k] ?? '') : ''; };
  return {
    category: normCategory(pick(/^(category|type|kind|section)$/i)),
    item: pick(/^(item|name|condition|diagnosis|title|description|drug|medication|allergen)$/i) || pick(/name|item/i),
    detail: pick(/^(detail|details|notes?|dose|reaction|comment|remarks)$/i),
    since: pick(/^(since|onset|date|start|year|diagnosed)/i),
    status: pick(/^(status|state|active)$/i),
  };
}
export function normCategory(c: string): string {
  const s = c.toLowerCase();
  if (/allerg/.test(s)) return 'Allergies';
  if (/medic|drug|rx|prescri/.test(s)) return 'Medications';
  if (/surg|procedure|operation/.test(s)) return 'Surgeries';
  if (/family/.test(s)) return 'Family history';
  if (/social|habit|smok|alcohol|lifestyle/.test(s)) return 'Social history';
  if (/immun|vaccin/.test(s)) return 'Immunizations';
  if (/condition|diagnos|problem|disease|chronic|medical/.test(s)) return 'Conditions';
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : 'Other';
}
export const HISTORY_ORDER = ['Allergies', 'Conditions', 'Medications', 'Surgeries', 'Family history', 'Social history', 'Immunizations'];

export function encounterFromRow(r: any): EncounterItem {
  const st = r?.status ?? r?.st ?? r?.IsSignedOff;
  return {
    id: String(r?.id ?? r?.EncounterIDAlt ?? ''),
    type: String(r?.c ?? r?.context ?? r?.Context ?? 'Encounter'),
    at: toDate(r?.startTime ?? r?.tm ?? r?.createdtime ?? r?.CreatedAT),
    doctor: String(r?.name ?? r?.d ?? r?.doctorName ?? ''),
    done: !!r?.endTime || st === true || st === 1 || st === '1' || /sign|complet|close/i.test(String(st ?? '')),
  };
}

// ======================================================================
// Insights
// ======================================================================
const fmt = (v: number | null, step = 1) => (v === null ? '—' : String(round(v, step)));
const dateText = (d: Date | null) => (d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'unknown date');

export function vitalInsights(series: VitalSeries[], readings: VitalsReading[]): Insight[] {
  const out: Insight[] = [];
  const get = (k: string) => series.find(s => s.key === k);
  const latest = [...readings].sort(byTime).pop() ?? null;

  // latest values out of range
  for (const s of series) {
    if (s.level === 'critical' || s.level === 'high' || s.level === 'low') {
      if (s.key === 'Diastolic' && get('Systolic') && get('Systolic')!.level !== 'normal') continue;   // BP once
      const label = s.key === 'Systolic' && get('Diastolic') ? 'Blood pressure' : s.def.Label;
      const value = s.key === 'Systolic' && get('Diastolic')?.latest !== null ? `${fmt(s.latest)}/${fmt(get('Diastolic')!.latest)}` : fmt(s.latest, s.def.Step);
      const range = s.def.Low !== null && s.def.High !== null ? ` (normal ${s.def.Low}–${s.def.High})` : '';
      out.push({
        severity: s.level === 'critical' ? 'critical' : 'warn', section: 'vitals', icon: s.def.Icon, key: s.key,
        title: `${label} ${s.level === 'critical' ? 'critical' : s.level} — ${value} ${s.def.Unit}`,
        detail: `Latest reading on ${dateText(s.points[s.points.length - 1].at)}${range}.`,
      });
    }
  }

  // repeated high BP
  const sys = get('Systolic');
  if (sys && sys.points.length >= 3) {
    const last = sys.points.slice(-4), high = last.filter(p => p.v > (sys.def.High ?? 139)).length;
    if (high >= 3) {
      const avg = Math.round(last.reduce((a, p) => a + p.v, 0) / last.length);
      out.push({ severity: 'warn', section: 'vitals', icon: 'monitor_heart', key: 'Systolic',
        title: `Systolic BP above range in ${high} of the last ${last.length} readings`, detail: `Average ${avg} mmHg. Consistent with sustained hypertension — consider review of BP management.` });
    }
  }

  // SpO2 drop
  const spo2 = get('OxygenSaturation');
  if (spo2 && spo2.previous !== null && spo2.latest !== null && spo2.previous - spo2.latest >= 3) {
    out.push({ severity: spo2.latest < 92 ? 'critical' : 'warn', section: 'vitals', icon: 'water_drop', key: 'OxygenSaturation',
      title: `SpO₂ fell from ${spo2.previous}% to ${spo2.latest}%`, detail: 'Drop of 3 points or more since the previous reading.' });
  }

  // weight change
  const w = get('Weight');
  if (w && w.points.length >= 2) {
    const first = w.points[0], last = w.points[w.points.length - 1], diff = last.v - first.v, pct = first.v ? (diff / first.v) * 100 : 0;
    if (Math.abs(pct) >= 5) {
      out.push({ severity: 'warn', section: 'vitals', icon: 'scale', key: 'Weight',
        title: `Weight ${diff < 0 ? 'loss' : 'gain'} of ${Math.abs(round(diff, 0.1))} kg (${Math.abs(round(pct, 0.1))}%)`,
        detail: `From ${first.v} kg on ${dateText(first.at)} to ${last.v} kg on ${dateText(last.at)}.` });
    }
  }

  // shock index
  for (const d of derived(latest)) {
    if (d.label === 'Shock index' && (d.level === 'critical' || d.level === 'high')) {
      out.push({ severity: d.level === 'critical' ? 'critical' : 'warn', section: 'vitals', icon: 'speed', key: 'HeartRate',
        title: `Shock index ${d.value}`, detail: 'Heart rate ÷ systolic BP above 0.9 can point to haemodynamic compromise.' });
    }
  }

  // stale vitals
  if (latest?.at) {
    const days = Math.floor((Date.now() - latest.at.getTime()) / 86400000);
    if (days > 180) out.push({ severity: 'info', section: 'vitals', icon: 'history', title: `Last vitals ${days} days ago`, detail: 'Consider recording a fresh set at this visit.' });
  }
  return out;
}

export function labInsights(series: LabSeries[]): Insight[] {
  const out: Insight[] = [];
  for (const s of series) {
    const lv = s.latest;
    const val = lv.v !== null ? `${round(lv.v, 0.01)} ${s.unit}`.trim() : lv.text;
    if (s.level === 'critical' || s.level === 'high' || s.level === 'low') {
      const move = s.direction === 'worse' ? ' — worse than last result' : s.direction === 'better' ? ' — improving' : '';
      out.push({
        severity: s.level === 'critical' ? 'critical' : 'warn', section: 'labs', icon: 'biotech', key: s.key,
        title: `${s.name} ${s.level === 'critical' ? 'critical' : s.level}: ${val}${move}`,
        detail: `${s.panel}${s.range ? ` · reference ${s.range} ${s.unit}`.trimEnd() : ''} · ${dateText(lv.at)}.`,
      });
    } else if (s.previous && s.previous.level !== 'normal' && s.previous.level !== 'none' && s.level === 'normal') {
      out.push({ severity: 'good', section: 'labs', icon: 'task_alt', key: s.key,
        title: `${s.name} back in range: ${val}`, detail: `Was ${s.previous.level} (${s.previous.v ?? s.previous.text}) on ${dateText(s.previous.at)}.` });
    }
  }
  return out;
}

export function historyInsights(history: HistoryItem[], encounters: EncounterItem[]): Insight[] {
  const out: Insight[] = [];
  const allergies = history.filter(h => h.category === 'Allergies' && !/inactive|resolved/i.test(h.status));
  if (allergies.length) {
    out.push({ severity: 'warn', section: 'history', icon: 'warning',
      title: `Allergies: ${allergies.map(a => a.item).join(', ')}`, detail: allergies.map(a => a.detail).filter(Boolean).join(' · ') || 'Check before prescribing.' });
  }
  const meds = history.filter(h => h.category === 'Medications' && !/stop|inactive|discontinu/i.test(h.status));
  if (meds.length >= 5) {
    out.push({ severity: 'info', section: 'history', icon: 'medication', title: `${meds.length} active medications`, detail: 'Polypharmacy (5 or more) — consider a medication review.' });
  }
  const yearAgo = Date.now() - 365 * 86400000;
  const recent = encounters.filter(e => e.at && e.at.getTime() >= yearAgo);
  if (recent.length >= 6) {
    out.push({ severity: 'info', section: 'history', icon: 'event_repeat', title: `${recent.length} encounters in the last 12 months`, detail: 'Frequent visits — review for an underlying unresolved problem.' });
  }
  const open = encounters.filter(e => !e.done);
  if (open.length >= 2) {
    out.push({ severity: 'info', section: 'history', icon: 'pending_actions', title: `${open.length} encounters not signed off`, detail: 'Complete or sign off open notes.' });
  }
  return out;
}

const SEV_RANK: Record<Severity, number> = { critical: 0, warn: 1, info: 2, good: 3 };
export function sortInsights(list: Insight[]): Insight[] { return [...list].sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity]); }

// ======================================================================
// Sparkline / chart geometry (SVG)
// ======================================================================
export interface Chart { path: string; area: string; dots: { x: number; y: number; level: Level; label: string }[]; band: { y: number; h: number } | null; min: number; max: number; }

export function chart(values: { v: number | null; level?: Level; label?: string }[], low: number | null, high: number | null, w = 120, h = 32, pad = 3,
                      scale?: { min: number; max: number }): Chart | null {
  const pts = values.map((p, i) => ({ ...p, i })).filter(p => p.v !== null) as { v: number; level?: Level; label?: string; i: number }[];
  if (!pts.length) return null;
  // scale: share one y-axis between two lines (e.g. systolic + diastolic)
  let min = Math.min(...pts.map(p => p.v), ...(low !== null ? [low] : []), ...(scale ? [scale.min] : []));
  let max = Math.max(...pts.map(p => p.v), ...(high !== null ? [high] : []), ...(scale ? [scale.max] : []));
  if (min === max) { min -= 1; max += 1; }
  const span = max - min, ex = span * 0.08; min -= ex; max += ex;
  const n = values.length;
  const x = (i: number) => (n === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1));
  const y = (v: number) => pad + (1 - (v - min) / (max - min)) * (h - 2 * pad);
  const dots = pts.map(p => ({ x: round(x(p.i), 0.1), y: round(y(p.v), 0.1), level: p.level ?? 'normal', label: p.label ?? String(p.v) }));
  const path = dots.map((d, i) => `${i ? 'L' : 'M'}${d.x} ${d.y}`).join(' ');
  const area = dots.length > 1 ? `${path} L${dots[dots.length - 1].x} ${h} L${dots[0].x} ${h} Z` : '';
  const band = low !== null || high !== null
    ? (() => { const top = y(Math.min(high ?? max, max)), bot = y(Math.max(low ?? min, min)); return { y: round(top, 0.1), h: round(Math.max(bot - top, 0), 0.1) }; })()
    : null;
  return { path, area, dots, band, min, max };
}
