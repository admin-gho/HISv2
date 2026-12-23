import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { GhoIcon } from './icon';

/** Same shape as Angular Material's PageEvent, so handlers keep working. */
export interface GhoPageEvent { pageIndex: number; pageSize: number; length: number; previousPageIndex?: number; }

/**
 * Pagination bar, replaces <mat-paginator>:
 *   <gho-pager [length]="n" [pageIndex]="i" [pageSize]="15" [pageSizeOptions]="[10, 15, 25]" (page)="onPage($event)" />
 */
@Component({
  selector: 'gho-pager',
  standalone: true,
  imports: [GhoIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pager.html',
  styleUrl: './pager.scss',
})
export class GhoPager {
  length = input(0);
  pageIndex = input(0);
  pageSize = input(10);
  pageSizeOptions = input<number[]>([10, 25, 50]);
  hidePageSize = input(false);
  showFirstLastButtons = input(true);
  page = output<GhoPageEvent>();

  pageCount = computed(() => Math.max(1, Math.ceil(this.length() / Math.max(1, this.pageSize()))));
  index = computed(() => Math.min(this.pageIndex(), this.pageCount() - 1));
  from = computed(() => (this.length() ? this.index() * this.pageSize() + 1 : 0));
  to = computed(() => Math.min((this.index() + 1) * this.pageSize(), this.length()));

  /** 1 … 4 5 6 … 12 */
  buttons = computed<(number | '…')[]>(() => {
    const last = this.pageCount(), cur = this.index() + 1;
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const a = Math.max(2, cur - 1), b = Math.min(last - 1, cur + 1);
    const mid = Array.from({ length: b - a + 1 }, (_, i) => a + i);
    return [1, ...(a > 2 ? ['…' as const] : []), ...mid, ...(b < last - 1 ? ['…' as const] : []), last];
  });

  go(i: number) {
    const next = Math.min(Math.max(0, i), this.pageCount() - 1);
    if (next === this.index()) return;
    this.page.emit({ pageIndex: next, pageSize: this.pageSize(), length: this.length(), previousPageIndex: this.index() });
  }

  setSize(v: string) {
    const size = Number(v) || this.pageSize();
    this.page.emit({ pageIndex: 0, pageSize: size, length: this.length(), previousPageIndex: this.index() });
  }
}
