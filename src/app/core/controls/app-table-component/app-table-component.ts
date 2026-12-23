import { GhoIcon } from '../ui/icon';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  LOCALE_ID,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet, formatDate } from '@angular/common';

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'purple' | 'neutral';

export interface TableColumn<T = any> {
  /** Field on the row. Dot paths work: "patient.name" */
  key: string;
  header: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  /**
   * text   – plain value (default)
   * badge  – coloured pill, colour comes from `badgeMap`
   * avatar – initials circle + bold name
   * date   – formatted with `dateFormat`
   * For anything else, use <ng-template appTableCell="key">.
   */
  type?: 'text' | 'badge' | 'avatar' | 'date';
  badgeMap?: Record<string, BadgeVariant>;
  dateFormat?: string;
  /** Build the shown text yourself instead of reading row[key]. */
  format?: (row: T) => string;
  strikeWhen?: (row: T) => boolean;
  bold?: boolean;
}

/** Marks an <ng-template> as the renderer for one column. */
@Directive({ selector: 'ng-template[appTableCell]', standalone: true })
export class TableCellDirective {
  readonly key = input.required<string>({ alias: 'appTableCell' });
  readonly template = inject(TemplateRef);
}

/* ------------------------------------------------------------------ */
/* Helpers (pure, easy to unit test)                                   */
/* ------------------------------------------------------------------ */

const ALL = '__all__';
const DEFAULT_HIDDEN_KEYS = ['id', 'appointmentid', 'appointment id', 'apptid', 'orderid', 'laborderid'];
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

/** "NoteType" -> "Note type", "created_at" -> "Created at", "MRN" stays "MRN". */
function humanize(key: string): string {
  if (key === key.toUpperCase()) return key;
  const text = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Build columns from the row fields (used when no `columns` are given). */
function buildColumns<T>(
  rows: T[],
  hidden: Set<string>,
  overrides: Record<string, Partial<TableColumn<T>>>
): TableColumn<T>[] {
  const keys = new Set<string>();
  rows.slice(0, 20).forEach((row) => Object.keys((row ?? {}) as object).forEach((k) => keys.add(k)));

  const overrideByName = new Map(Object.entries(overrides).map(([k, v]) => [k.toLowerCase(), v]));

  return [...keys]
    .filter((key) => !hidden.has(key.toLowerCase()))
    .map((key) => {
      const sample = rows.map((r) => (r as any)?.[key]).find((v) => v != null);
      const isDate = typeof sample === 'string' && ISO_DATE_TIME.test(sample);
      return {
        key,
        header: humanize(key),
        ...(isDate ? { type: 'date' as const } : {}),
        ...overrideByName.get(key.toLowerCase()),
      };
    });
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [NgTemplateOutlet, GhoIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-table-component.html',
  styleUrl: './app-table-component.scss',
})
export class DataTableComponent<T = any> {
  private readonly locale = inject(LOCALE_ID);

  /* ----- Inputs ----- */
  readonly data = input<T[]>([]);
  /** Leave empty to build columns from the row fields. */
  readonly columns = input<TableColumn<T>[]>([]);
  /** Auto-columns: extra fields to hide (ids are always hidden). */
  readonly hiddenKeys = input<string[]>([]);
  /** Auto-columns: tweak one column by field name (case-insensitive). */
  readonly columnOverrides = input<Record<string, Partial<TableColumn<T>>>>({});
  /** Drop the first item of `data` before it reaches columns, search, sort or the table. */
  readonly hideFirstRow = input(false);

  /** Field used to build the filter chips, e.g. "status". Omit for no chips. */
  readonly filterKey = input<string | null>(null);
  readonly filterOptions = input<string[] | null>(null);
  readonly searchKeys = input<string[] | null>(null);

  readonly title = input('');
  readonly countLabel = input('');
  readonly allLabel = input('All');
  readonly searchable = input(true);
  readonly searchPlaceholder = input('Search');
  readonly paginated = input(true);
  readonly pageSizeOptions = input([10, 15, 25, 50]);
  readonly pageSizeValue = input(15);
  readonly showPageSize = input(true);
  readonly rowKey = input('id');
  readonly rowClickable = input(true);
  readonly showRowArrow = input(true);
  /** Turn off when the table sits inside another card. */
  readonly bordered = input(true);
  readonly emptyMessage = input('No results match your filters.');

  /* ----- Outputs ----- */
  readonly rowClick = output<T>();
  /** The chosen filter value, or null for "All". */
  readonly filterChange = output<string | null>();

  /* ----- Custom cell templates ----- */
  private readonly cellDirectives = contentChildren(TableCellDirective);
  private readonly cellTemplates = computed(
    () => new Map(this.cellDirectives().map((d) => [d.key(), d.template] as const))
  );

  /* ----- State ----- */
  protected readonly ALL = ALL;
  protected readonly query = signal('');
  protected readonly activeFilter = signal(ALL);
  protected readonly sort = signal<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  private readonly requestedPage = signal(1);
  private readonly pageSizeChoice = signal<number | null>(null);

  /* ----- Derived ----- */
  /** `data()` with its first item dropped when `hideFirstRow` is set. Every other
   *  computed (columns, chips, totals, filtering, sorting, paging) reads this
   *  instead of `data()` directly, so the hidden row never surfaces anywhere. */
  protected readonly effectiveData = computed(() => {
    const rows = this.data();
    return this.hideFirstRow() && rows.length > 0 ? rows.slice(1) : rows;
  });

  protected readonly pageSize = computed(() => this.pageSizeChoice() ?? this.pageSizeValue());
  protected readonly total = computed(() => this.effectiveData().length);

  protected readonly cols = computed(() => {
    const explicit = this.columns();
    if (explicit.length) return explicit;
    const hidden = new Set([...DEFAULT_HIDDEN_KEYS, ...this.hiddenKeys()].map((k) => k.toLowerCase()));
    return buildColumns(this.effectiveData(), hidden, this.columnOverrides());
  });

  protected readonly colspan = computed(() => this.cols().length + (this.showRowArrow() ? 1 : 0));

  protected readonly chips = computed(() => {
    const key = this.filterKey();
    if (!key) return [];
    const counts = new Map<string, number>();
    for (const row of this.effectiveData()) {
      const value = String(this.read(row, key) ?? '');
      if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const labels = this.filterOptions() ?? [...counts.keys()];
    return labels.map((label) => ({ label, count: counts.get(label) ?? 0 }));
  });

  protected readonly filtered = computed(() => {
    const filterKey = this.filterKey();
    const active = this.activeFilter();
    const query = this.query().trim().toLowerCase();
    const searchKeys = this.searchKeys() ?? this.cols().map((c) => c.key);

    let rows = this.effectiveData().filter((row) => {
      if (filterKey && active !== ALL && String(this.read(row, filterKey)) !== active) return false;
      if (!query) return true;
      return searchKeys.some((k) => String(this.read(row, k) ?? '').toLowerCase().includes(query));
    });

    const sort = this.sort();
    if (sort) {
      const dir = sort.dir === 'asc' ? 1 : -1;
      rows = [...rows].sort((x, y) => {
        const a = this.read(x, sort.key);
        const b = this.read(y, sort.key);
        if (a == null) return b == null ? 0 : 1; // empty values always last
        if (b == null) return -1;
        return compareValues(a, b) * dir;
      });
    }
    return rows;
  });

  protected readonly pageCount = computed(() =>
    this.paginated() ? Math.max(1, Math.ceil(this.filtered().length / this.pageSize())) : 1
  );
  /** Clamped, so the page never points past the end after the data shrinks. */
  protected readonly page = computed(() => Math.min(this.requestedPage(), this.pageCount()));

  protected readonly rows = computed(() => {
    if (!this.paginated()) return this.filtered();
    const start = (this.page() - 1) * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  protected readonly range = computed(() => {
    const of = this.filtered().length;
    const start = (this.page() - 1) * this.pageSize();
    return { from: of ? start + 1 : 0, to: Math.min(start + this.pageSize(), of), of };
  });

  /** Hide the footer when everything fits on one small page. */
  protected readonly showFooter = computed(
    () => this.paginated() && this.filtered().length > Math.min(this.pageSize(), ...this.pageSizeOptions())
  );

  /** 1 … 4 5 6 … 12 */
  protected readonly pageButtons = computed<(number | '…')[]>(() => {
    const last = this.pageCount();
    const current = this.page();
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const from = Math.max(2, current - 1);
    const to = Math.min(last - 1, current + 1);
    return [1, ...(from > 2 ? ['…' as const] : []), ...range(from, to), ...(to < last - 1 ? ['…' as const] : []), last];
  });

  /* ----- Handlers ----- */
  protected setFilter(value: string): void {
    this.activeFilter.set(value);
    this.requestedPage.set(1);
    this.filterChange.emit(value === ALL ? null : value);
  }

  protected onSearch(value: string): void {
    this.query.set(value);
    this.requestedPage.set(1);
  }

  protected setPageSize(size: number): void {
    this.pageSizeChoice.set(size);
    this.requestedPage.set(1);
  }

  protected goTo(page: number | '…'): void {
    if (page !== '…') this.requestedPage.set(Math.min(Math.max(1, page), this.pageCount()));
  }

  /** asc -> desc -> off */
  protected toggleSort(col: TableColumn<T>): void {
    const current = this.sort();
    if (current?.key !== col.key) this.sort.set({ key: col.key, dir: 'asc' });
    else this.sort.set(current.dir === 'asc' ? { key: col.key, dir: 'desc' } : null);
    this.requestedPage.set(1);
  }

  protected onRowClick(row: T): void {
    if (this.rowClickable()) this.rowClick.emit(row);
  }

  /* ----- Template helpers ----- */
  protected cellTemplate(key: string): TemplateRef<unknown> | null {
    return this.cellTemplates().get(key) ?? null;
  }

  protected read(row: T, path: string): any {
    return path.split('.').reduce((value: any, key) => value?.[key], row);
  }

  protected display(row: T, col: TableColumn<T>): string {
    if (col.format) return col.format(row);
    const value = this.read(row, col.key);
    if (value == null || value === '') return '';
    if (col.type === 'date') {
      try {
        return formatDate(value, col.dateFormat ?? 'd MMM y, h:mm a', this.locale);
      } catch {
        return String(value);
      }
    }
    return String(value);
  }

  protected variant(row: T, col: TableColumn<T>): BadgeVariant {
    return col.badgeMap?.[String(this.read(row, col.key) ?? '')] ?? 'neutral';
  }

  protected ariaSort(col: TableColumn<T>): 'ascending' | 'descending' | 'none' | null {
    if (!col.sortable) return null;
    const sort = this.sort();
    if (sort?.key !== col.key) return 'none';
    return sort.dir === 'asc' ? 'ascending' : 'descending';
  }

  protected initials(name: string): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    const letters = words.length === 1 ? words[0][0] : words[0][0] + words[words.length - 1][0];
    return letters.toUpperCase();
  }

  protected rowId(row: T, index: number): unknown {
    return this.read(row, this.rowKey()) ?? index;
  }
}

function range(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}