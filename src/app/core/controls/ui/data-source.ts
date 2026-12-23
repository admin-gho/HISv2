/**
 * Drop-in for MatTableDataSource (the parts the app uses): data, filter, filteredData,
 * filterPredicate, sort, sortingDataAccessor, paginator. No Angular Material.
 */
export interface GhoSortState { active: string; direction: 'asc' | 'desc' | ''; }
export interface GhoPagerState { pageIndex: number; pageSize: number; firstPage?: () => void; }

export class GhoTableDataSource<T = any> {
  private _data: T[] = [];
  private _filter = '';
  sort: GhoSortState | null = null;
  paginator: any = null; // { pageIndex, pageSize, firstPage?() }

  /** Bumps on every change, so OnPush views / computed signals can track it. */
  version = 0;

  filterPredicate: (row: T, filter: string) => boolean = (row, filter) =>
    Object.values(row as any).some((v) => String(v ?? '').toLowerCase().includes(filter));

  sortingDataAccessor: (row: T, col: string) => string | number = (row, col) => {
    const v = (row as any)?.[col];
    if (v == null) return '';
    const n = Number(v);
    return typeof v === 'number' || (String(v).trim() !== '' && !isNaN(n)) ? n : String(v).toLowerCase();
  };

  constructor(initial: T[] = []) { this._data = initial ?? []; }

  get data(): T[] { return this._data; }
  set data(v: T[]) { this._data = v ?? []; this.version++; }

  get filter(): string { return this._filter; }
  set filter(v: string) { this._filter = String(v ?? '').trim().toLowerCase(); if (this.paginator) this.paginator.pageIndex = 0; this.version++; }

  get filteredData(): T[] {
    const f = this._filter;
    return f ? this._data.filter((r) => this.filterPredicate(r, f)) : this._data;
  }

  /** Filtered then sorted rows (all pages). */
  get sortedData(): T[] {
    const rows = [...this.filteredData];
    const s = this.sort;
    if (!s || !s.active || !s.direction) return rows;
    const dir = s.direction === 'asc' ? 1 : -1;
    return rows.sort((a, b) => {
      const x = this.sortingDataAccessor(a, s.active), y = this.sortingDataAccessor(b, s.active);
      return (x < y ? -1 : x > y ? 1 : 0) * dir;
    });
  }

  /** Rows for the current page. */
  get pageData(): T[] {
    const rows = this.sortedData, p = this.paginator;
    if (!p) return rows;
    const start = p.pageIndex * p.pageSize;
    return rows.slice(start, start + p.pageSize);
  }
}
