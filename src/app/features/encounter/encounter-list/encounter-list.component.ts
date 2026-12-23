import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** One place that knows the row column names (DB names vary: c/context, createdtime/tm, name/doctorName…). */
export interface EncInfo { id: string; type: string; cat: string; time: string | null; doctor: string; done: boolean; source: string; row: any; }

/** Category tiles, in display order. Matching uses MATCH_ORDER (most specific first); nothing matches → Other. */
export interface EncCategory { key: string; label: string; icon: string; words: RegExp | null; }
export const CATEGORIES: EncCategory[] = [
  { key: 'assessment',   label: 'Assessment',   icon: 'assignment_ind', words: /intake|assess|triage|nurs|vital|screen/i },
  { key: 'consultation', label: 'Consultation', icon: 'stethoscope',    words: /consult|doctor|physician|visit|progress|soap|clinic|opd/i },
  { key: 'followup',     label: 'Follow-up',    icon: 'event_repeat',   words: /follow|review|revisit|recheck/i },
  { key: 'procedure',    label: 'Procedure',    icon: 'healing',        words: /procedure|surg|dressing|inject|vaccin|minor|op\b/i },
  { key: 'diagnostics',  label: 'Lab & imaging', icon: 'biotech',       words: /lab|imaging|x-?ray|radiol|scan|ultra|ecg|mri|ct\b/i },
  { key: 'telehealth',   label: 'Telehealth',   icon: 'videocam',       words: /tele|video|virtual|phone|remote/i },
  { key: 'emergency',    label: 'Emergency',    icon: 'emergency',      words: /emerg|urgent|casualty|\ber\b/i },
  { key: 'other',        label: 'Other',        icon: 'folder_open',    words: null },
];
const MATCH_ORDER = ['emergency', 'telehealth', 'diagnostics', 'procedure', 'followup', 'assessment', 'consultation'];
export function categorize(type: string): string {
  return MATCH_ORDER.find(k => CATEGORIES.find(c => c.key === k)?.words?.test(type)) ?? 'other';
}

export function encInfo(r: any): EncInfo {
  const st = r?.status ?? r?.st ?? r?.IsSignedOff;
  const type = String(r?.c ?? r?.context ?? r?.Context ?? 'Encounter');
  return {
    id: String(r?.id ?? r?.EncounterIDAlt ?? '0'),
    type,
    cat: categorize(`${type} ${r?.type ?? ''} ${r?.encounterType ?? ''}`),
    time: r?.startTime ?? r?.tm ?? r?.createdtime ?? r?.CreatedAT ?? null,
    doctor: r?.name ?? r?.d ?? r?.doctorName ?? '',
    done: !!r?.endTime || st === true || st === 1 || st === '1' || /sign|complet|close/i.test(String(st ?? '')),
    source: r?.source ?? r?.Source ?? ((r?.scribeSessionId || r?.sessionId) ? 'Scribe' : 'Manual'),
    row: r,
  };
}

/** SQL UTC time without a zone → local Date. */
export function toLocal(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const d = new Date(hasZone ? value : value.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? null : d;
}

type Filter = 'All' | 'Open' | 'Completed';

@Component({
  selector: 'app-encounter-list',
  standalone: true,
  imports: [DatePipe, FormsModule, GhoIcon],
  templateUrl: './encounter-list.component.html',
  styleUrl: './encounter-list.component.scss',
})
export class EncounterListComponent {
  private srv = inject(GHOService);

  readonly patientId = input<string>('0');
  readonly encounterId = model<string>('0');
  readonly selected = output<any>();                 // the raw row

  readonly encs = signal<EncInfo[]>([]);
  readonly loading = signal(false);
  readonly message = signal('');
  readonly search = signal('');
  readonly filter = signal<Filter>('All');
  readonly category = signal('all');
  readonly page = signal(0);
  readonly filters: Filter[] = ['All', 'Open', 'Completed'];
  readonly pageSize = 15;
  readonly toLocal = toLocal;

  readonly visible = computed(() => {
    const q = this.search().trim().toLowerCase(), f = this.filter(), c = this.category();
    return this.encs().filter(e =>
      (c === 'all' || e.cat === c) &&
      (f === 'All' || (f === 'Completed') === e.done) &&
      (!q || [e.type, e.doctor, e.id].some(v => v.toLowerCase().includes(q))));
  });
  /** All + every category that has encounters (empty ones are hidden). */
  readonly tiles = computed(() => {
    const list = this.encs();
    const open = (k: string) => list.filter(e => (k === 'all' || e.cat === k) && !e.done).length;
    return [
      { key: 'all', label: 'All', icon: 'apps', count: list.length, open: open('all') },
      ...CATEGORIES.map(c => ({ key: c.key, label: c.label, icon: c.icon,
        count: list.filter(e => e.cat === c.key).length, open: open(c.key) })).filter(t => t.count > 0),
    ];
  });
  /** Icon of a row's category. */
  catIcon(e: EncInfo) { return CATEGORIES.find(c => c.key === e.cat)?.icon ?? 'folder_open'; }

  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visible().length / this.pageSize)));
  readonly pageText = computed(() => {
    const total = this.visible().length, from = this.page() * this.pageSize + 1;
    return total ? `${from}–${Math.min(from + this.pageSize - 1, total)} of ${total}` : '';
  });
  /** Current page grouped by day: Today, Yesterday, 4 Dec 2026… */
  readonly groups = computed(() => {
    const start = this.page() * this.pageSize, out: { label: string; items: EncInfo[] }[] = [];
    for (const e of this.visible().slice(start, start + this.pageSize)) {
      const label = this.dayLabel(toLocal(e.time));
      const g = out.find(x => x.label === label);
      g ? g.items.push(e) : out.push({ label, items: [e] });
    }
    return out;
  });

  constructor() {
    effect(() => { const pid = this.patientId(); untracked(() => this.load(pid)); });
  }

  load(pid: string = this.patientId()) {
    if (!pid || pid === '0') { this.encs.set([]); return; }
    const tv: tags[] = [{ T: 'dk1', V: String(pid) }, { T: 'c10', V: '1.3' }];
    this.loading.set(true);
    this.message.set('');
    this.srv.getdata('encounter', tv).subscribe({
      next: r => {
        if (pid !== this.patientId()) return;        // patient changed while loading
        this.loading.set(false);
        if (r.Status != 1) { this.message.set(r.Info || 'Unable to load encounters.'); return; }
        const rows = ((r.Data?.[0] ?? []) as any[]).map(encInfo);
        rows.sort((a, b) => (toLocal(b.time)?.getTime() ?? 0) - (toLocal(a.time)?.getTime() ?? 0));   // newest first
        this.encs.set(rows);
        if (this.category() !== 'all' && !rows.some(e => e.cat === this.category())) this.category.set('all');
        this.page.set(0);
      },
      error: () => { this.loading.set(false); this.message.set('Unable to load encounters.'); },
    });
  }

  pick(e: EncInfo) { this.encounterId.set(e.id); this.selected.emit(e.row); }
  isActive(e: EncInfo) { return e.id === String(this.encounterId()); }
  count(f: Filter) {
    const c = this.category();
    return this.encs().filter(e => (c === 'all' || e.cat === c) && (f === 'All' || (f === 'Completed') === e.done)).length;
  }
  setCategory(k: string) { this.category.set(this.category() === k && k !== 'all' ? 'all' : k); this.page.set(0); }
  setSearch(v: string) { this.search.set(v); this.page.set(0); }
  setFilter(f: Filter) { this.filter.set(f); this.page.set(0); }
  goPage(p: number) { this.page.set(Math.min(Math.max(0, p), this.pageCount() - 1)); }

  private dayLabel(d: Date | null): string {
    if (!d) return 'No date';
    const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(new Date()) - day(d)) / 86400000);
    return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday'
      : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
}
