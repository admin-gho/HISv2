import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild, input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GHOUtitity } from '../../../services/utilities';
import { GhoIcon } from '../../../core/controls/ui/icon';

type Row = Record<string, any>;
type State = 'active' | 'scheduled' | 'expired' | 'inactive';

interface Ad {
  row: Row;
  id: string;
  title: string;
  text: string;
  img: string;
  start: Date | null;
  end: Date | null;
  startText: string;
  endText: string;
  state: State;
  meta: { k: string; v: string }[];
}

const TAG = 'tenantad';

@Component({
  standalone: true,
  selector: 'app-advertisements',
  imports: [GhoIcon, GHODataWindow, FileUpload],
  templateUrl: './advertisements.html',
  styleUrl: './advertisements.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Advertisements implements OnInit {
  private utl = inject(GHOUtitity);

  readonly tenantId = input<string>('2');

  // ---------- list ----------
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly query = signal('');
  readonly state = signal<State | 'all'>('all');

  // ---------- edit blade (same as before) ----------
  readonly isLeave = signal(false);
  readonly edittitle = signal('');
  readonly activeEditTag = signal('');
  readonly currentAdKey = signal<string | null>(null);
  readonly leaveedit = viewChild<GHODataWindow>('leaveedit');

  // ---------- column detection (SQL aliases vary) ----------
  private col(re: RegExp, not?: RegExp) {
    return Object.keys(this.rows()[0] ?? {}).find(k => re.test(k) && !(not && not.test(k))) ?? null;
  }
  private readonly keys = computed(() => {
    const id = this.col(/^(id|adid|ad id|tenantadid)$/i);
    const title = this.col(/title|heading|^name$|caption|headline/i);
    const text = this.col(/desc|detail|content|message|body|text/i, /url/i);
    const img = this.col(/^_url$|image|img|banner|photo|iurl|url/i);
    const start = this.col(/start|from|valid\s*from|publish/i);
    const end = this.col(/end|to$|till|until|expir|valid\s*to/i);
    const status = this.col(/status|active|enabled|published/i);
    return { id, title, text, img, start, end, status };
  });

  readonly ads = computed<Ad[]>(() => {
    const k = this.keys(), today = this.startOfDay(new Date());
    const used = new Set(Object.values(k).filter(Boolean) as string[]);
    return this.rows().map((r, i) => {
      const start = k.start ? this.toDate(r[k.start]) : null;
      const end = k.end ? this.toDate(r[k.end]) : null;
      let state: State = 'active';
      const s = k.status ? String(r[k.status] ?? '').toLowerCase() : '';
      if (k.status && /^(0|false|no|inactive|disabled|draft|unpublished)$/.test(s)) state = 'inactive';
      else if (end && end < today) state = 'expired';
      else if (start && start > today) state = 'scheduled';
      return {
        row: r,
        id: String(k.id ? r[k.id] : Object.values(r)[0] ?? i),
        title: String((k.title ? r[k.title] : '') || 'Untitled advertisement'),
        text: String((k.text ? r[k.text] : '') ?? ''),
        img: String((k.img ? r[k.img] : '') ?? ''),
        start, end,
        startText: k.start ? String(r[k.start] ?? '') : '',
        endText: k.end ? String(r[k.end] ?? '') : '',
        state,
        meta: Object.keys(r).filter(c => !used.has(c) && !/^_|id$/i.test(c) && r[c] !== null && r[c] !== '')
          .slice(0, 3).map(c => ({ k: this.label(c), v: String(r[c]) })),
      };
    });
  });

  readonly counts = computed(() => {
    const c = { all: 0, active: 0, scheduled: 0, expired: 0, inactive: 0 };
    for (const a of this.ads()) { c.all++; c[a.state]++; }
    return c;
  });

  readonly tabs: { key: State | 'all'; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'expired', label: 'Expired' },
    { key: 'inactive', label: 'Inactive' },
  ];

  readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase(), st = this.state();
    return this.ads()
      .filter(a => st === 'all' || a.state === st)
      .filter(a => !q || Object.values(a.row).some(v => String(v ?? '').toLowerCase().includes(q)));
  });

  ngOnInit() { this.load(); }

  // ================= data =================
  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const obs = await this.utl.list(this.tenantId(), TAG, '');
      const r: any = await firstValueFrom(obs);
      this.rows.set(Array.isArray(r?.[0]) ? r[0] : []);
    } catch (err: any) {
      this.rows.set([]);
      this.error.set(err?.message ?? 'Could not load advertisements.');
    } finally {
      this.loading.set(false);
    }
  }

  // ================= edit blade =================
  openAdEdit(k: any): void {
    const key = k == null || k === 'xx' ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add Advertisement' : 'Edit Advertisement';
    this.activeEditTag.set(TAG);
    this.currentAdKey.set(key !== 'xx' ? key : null);
    this.leaveedit()?.retrievedata(TAG, title, key, this.tenantId());
    this.edittitle.set(title);
    this.isLeave.set(true);
  }

  onSaveSuccess(d: any): void {
    if (d && d[1] === TAG) {
      if (d[0]) this.currentAdKey.set(d[0].toString());   // new ad saved → attachments enabled
      this.load();
    }
  }

  onAdFileUploadCompleted(success: boolean): void { if (success) this.load(); }

  closeBlade(): void {
    this.isLeave.set(false);
    this.activeEditTag.set('');
    this.currentAdKey.set(null);
  }

  // ================= helpers =================
  setState(s: State | 'all') { this.state.set(s); }
  clearFilters() { this.query.set(''); this.state.set('all'); }
  imgFailed(a: Ad) { this.rows.update(l => l.map(r => r === a.row ? { ...r, [this.keys().img!]: '' } : r)); }
  stateLabel(s: State) { return { active: 'Active', scheduled: 'Scheduled', expired: 'Expired', inactive: 'Inactive' }[s]; }
  /** "Ends in 3 days" / "Starts tomorrow" / "Ended 5 days ago". */
  timing(a: Ad): string {
    const today = this.startOfDay(new Date()).getTime(), day = 86400000;
    const rel = (d: Date) => Math.round((d.getTime() - today) / day);
    if (a.state === 'scheduled' && a.start) { const n = rel(a.start); return n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`; }
    if (a.state === 'expired' && a.end) { const n = -rel(a.end); return n === 0 ? 'Ended today' : n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`; }
    if (a.state === 'active' && a.end) { const n = rel(a.end); return n === 0 ? 'Ends today' : n === 1 ? 'Ends tomorrow' : `Ends in ${n} days`; }
    return '';
  }
  label(k: string) {
    const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  private toDate(v: any): Date | null {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? null : this.startOfDay(d);
  }
  private startOfDay(d: Date) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
}
