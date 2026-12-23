import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHOUtitity } from '../../../services/utilities';
import { Row, colLabel, findKey, idOf, tone } from './gho-ui';
import { GhoIcon } from '../../../core/controls/ui/icon';

/**
 * Small list of an employee's records (leave, experience, education, specialty) shown as a timeline.
 * Loads utl.list(key, tag, '') — same data the old gho-table showed (tag + detailkey).
 */
@Component({
  selector: 'gho-record-list',
  standalone: true,
  imports: [GhoIcon],
  templateUrl: './record-list.html',
  styleUrls: ['./gho-ui.css', './record-list.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordList {
  private utl = inject(GHOUtitity);

  readonly tag = input.required<string>();
  readonly detailKey = input<string | null>(null);
  readonly handle = input<number>(0);
  readonly title = input<string>('Records');
  readonly icon = input<string>('list');
  readonly addLabel = input<string>('Add');
  readonly emptyText = input<string>('Nothing added yet');

  readonly add = output<void>();
  readonly open = output<string>();

  readonly rows = signal<Row[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly items = computed(() => {
    const r0 = this.rows()[0];
    const from = findKey(r0, /start|from|joined|join|begin/i), to = findKey(r0, /end|to$|till|until|left|completed|year/i, /start/i);
    const status = findKey(r0, /status|approved/i);
    const title = findKey(r0, /title|name|degree|course|designation|position|special|type|reason|hospital|organi|company|institut/i, /id$/i)
      ?? Object.keys(r0 ?? {}).find(k => !/id$|^_/i.test(k) && k !== from && k !== to) ?? null;
    const sub = Object.keys(r0 ?? {}).find(k => k !== title && k !== from && k !== to && k !== status && !/id$|^_/i.test(k)
      && /hospital|organi|company|institut|universit|college|place|location|board|reason|remark|note|desc/i.test(k)) ?? null;
    const used = new Set([title, sub, from, to, status].filter(Boolean) as string[]);
    return this.rows().map(r => ({
      id: idOf(r),
      title: String((title ? r[title] : '') || '—'),
      sub: sub ? String(r[sub] ?? '') : '',
      from: from ? String(r[from] ?? '') : '',
      to: to ? String(r[to] ?? '') : '',
      status: status ? String(r[status] ?? '') : '',
      extra: Object.keys(r).filter(k => !used.has(k) && !/id$|^_/i.test(k) && r[k] !== null && r[k] !== '')
        .slice(0, 4).map(k => ({ k: colLabel(k), v: String(r[k]) })),
    }));
  });

  constructor() {
    effect(() => { this.tag(); this.detailKey(); this.handle(); untracked(() => this.load()); });
  }

  async load() {
    const key = this.detailKey();
    if (!key || key === '0') { this.rows.set([]); return; }
    this.loading.set(true);
    this.error.set('');
    try {
      const obs = await this.utl.list(key, this.tag(), '');
      const r: any = await firstValueFrom(obs);
      if (key === this.detailKey()) this.rows.set(Array.isArray(r?.[0]) ? r[0] : []);
    } catch (err: any) {
      this.rows.set([]);
      this.error.set(err?.message ?? 'Could not load.');
    } finally {
      this.loading.set(false);
    }
  }

  tone = tone;
}
