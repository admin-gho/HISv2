import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { GhoSortState, GhoTableDataSource } from './data-source';
import { GhoIcon } from './icon';
import { GhoPageEvent, GhoPager } from './pager';

/** Plain table for rows whose columns are known only at run time: sort, pages, click or Enter on a row. */
@Component({
  selector: 'gho-grid',
  imports: [GhoIcon, GhoPager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gho-table-wrap" tabindex="0" role="region" [attr.aria-label]="label()">
      <table class="gho-table">
        <thead><tr>
          @for (c of cols(); track c) {
            <th scope="col" [attr.aria-sort]="sort().active === c && sort().direction ? (sort().direction === 'asc' ? 'ascending' : 'descending') : null">
              @if (sortable()) {
                <button type="button" class="gho-sort" (click)="sortBy(c)">{{ c }}
                  <gho-icon>{{ sort().active !== c || !sort().direction ? 'unfold_more' : sort().direction === 'asc' ? 'arrow_upward' : 'arrow_downward' }}</gho-icon></button>
              } @else { {{ c }} }
            </th>
          }
        </tr></thead>
        <tbody>
          @for (r of view(); track r) {
            <tr class="clickable" tabindex="0" (click)="rowClick.emit(r)" (keydown.enter)="rowClick.emit(r)">
              @for (c of cols(); track c) { <td>{{ r[c] }}</td> }
            </tr>
          } @empty { <tr><td class="gho-table-empty" [attr.colspan]="cols().length || 1">{{ filter().trim() ? 'No matching rows' : 'No rows to show' }}</td></tr> }
        </tbody>
      </table>
    </div>
    @if (pageSize()) {
      <gho-pager [length]="found().length" [pageIndex]="page()" [pageSize]="size()" [pageSizeOptions]="pageSizeOptions()" [showFirstLastButtons]="true" (page)="onPage($event)" />
    }
  `,
})
export class GhoGrid {
  readonly rows = input.required<any[]>();
  readonly cols = input.required<string[]>();
  /** Text searched in every column. */
  readonly filter = input('');
  readonly label = input('Table');
  readonly sortable = input(true);
  /** 0 = no pages. */
  readonly pageSize = input(0);
  readonly pageSizeOptions = input<number[]>([10, 25, 50]);
  readonly rowClick = output<any>();

  readonly sort = signal<GhoSortState>({ active: '', direction: '' });
  readonly size = linkedSignal(() => this.pageSize());
  /** Back to page 1 when the rows change (new data or filter). */
  readonly page = linkedSignal({ source: () => [this.rows(), this.filter()], computation: () => 0 });
  readonly found = computed(() => {
    const ds = new GhoTableDataSource<any>(this.rows());
    ds.filter = this.filter();
    return ds.filteredData;
  });
  readonly view = computed(() => {
    const ds = new GhoTableDataSource<any>(this.found());
    ds.sort = this.sort();
    ds.paginator = this.size() ? { pageIndex: this.page(), pageSize: this.size() } : null;
    return ds.pageData;
  });

  sortBy(c: string) {
    const s = this.sort();
    this.sort.set({ active: c, direction: s.active !== c ? 'asc' : s.direction === 'asc' ? 'desc' : s.direction === 'desc' ? '' : 'asc' });
  }
  onPage(e: GhoPageEvent) { this.size.set(e.pageSize); this.page.set(e.pageIndex); }
}
