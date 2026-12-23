import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHOUtitity } from '../../../services/utilities';
import { Row, colLabel, findKey, idOf, initials, tone } from './gho-ui';
import { GhoIcon } from '../../../core/controls/ui/icon';

/**
 * Staff directory (employees / doctors): search, group chips, cards or table.
 * Loads utl.list(tenantId, tag, '') — same list the old gho-table showed (tag + detailkey).
 */
@Component({
  selector: 'gho-staff-list',
  standalone: true,
  imports: [GhoIcon],
  templateUrl: './staff-list.html',
  styleUrls: ['./gho-ui.css', './staff-list.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffList {
  private utl = inject(GHOUtitity);

  readonly tag = input.required<string>();             // 'employees' | 'doctors'
  readonly tenantId = input<string>('0');
  readonly title = input<string>('Staff');
  readonly icon = input<string>('groups');
  readonly addLabel = input<string>('Add');
  /** Column used for the filter chips (Department / Specialty). */
  readonly groupColumn = input<string>('Department');
  /** Change to reload (same idea as the old [handle]). */
  readonly handle = input<number>(0);
  readonly selectedId = input<string | null>(null);

  readonly add = output<void>();
  readonly open = output<string>();

  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly query = signal('');
  readonly group = signal<string | null>(null);
  readonly view = signal<'cards' | 'table'>('cards');

  private readonly k = computed(() => {
    const r = this.rows()[0];
    return {
      name: findKey(r, /^(name|full\s*name|employee\s*name|doctor\s*name|doctor|employee)$/i) ?? findKey(r, /name/i, /dept|depart|desig|special|user/i),
      role: findKey(r, /desig|title|role|position/i),
      group: findKey(r, new RegExp('^' + this.groupColumn() + '$', 'i')) ?? findKey(r, /dept|depart|special/i),
      phone: findKey(r, /phone|mobile|contact/i),
      email: findKey(r, /mail/i),
      status: findKey(r, /status|active/i),
      img: findKey(r, /^_url$|image|photo|avatar|iurl|img/i),
    };
  });

  readonly cols = computed(() => Object.keys(this.rows()[0] ?? {}).filter(c => !/^_|^id$|url$|image|photo|avatar|img/i.test(c)));

  readonly groups = computed(() => {
    const g = this.k().group;
    if (!g) return [];
    const m = new Map<string, number>();
    for (const r of this.rows()) { const v = String(r[g] ?? '').trim() || '—'; m.set(v, (m.get(v) ?? 0) + 1); }
    return [...m].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
  });

  readonly people = computed(() => {
    const k = this.k(), q = this.query().trim().toLowerCase(), g = this.group();
    return this.rows()
      .filter(r => !g || !k.group || (String(r[k.group] ?? '').trim() || '—') === g)
      .filter(r => !q || Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)))
      .map(r => ({
        row: r, id: idOf(r),
        name: String((k.name ? r[k.name] : '') || 'Unnamed'),
        role: k.role ? String(r[k.role] ?? '') : '',
        group: k.group ? String(r[k.group] ?? '') : '',
        phone: k.phone ? String(r[k.phone] ?? '') : '',
        email: k.email ? String(r[k.email] ?? '') : '',
        status: k.status ? String(r[k.status] ?? '') : '',
        img: k.img ? String(r[k.img] ?? '') : '',
      }));
  });

  constructor() {
    effect(() => { this.tag(); this.tenantId(); this.handle(); untracked(() => this.load()); });
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const obs = await this.utl.list(this.tenantId(), this.tag(), '');
      const r: any = await firstValueFrom(obs);
      this.rows.set(Array.isArray(r?.[0]) ? r[0] : []);
    } catch (err: any) {
      this.rows.set([]);
      this.error.set(err?.message ?? 'Could not load the list.');
    } finally {
      this.loading.set(false);
    }
  }

  setGroup(v: string | null) { this.group.set(this.group() === v ? null : v); }
  clear() { this.query.set(''); this.group.set(null); }
  label = colLabel;
  tone = tone;
  initials = initials;
  imgFailed(p: { row: Row }) { const k = this.k().img; if (k) this.rows.update(l => l.map(r => r === p.row ? { ...r, [k]: '' } : r)); }
}
