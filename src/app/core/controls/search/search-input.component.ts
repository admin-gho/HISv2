import { ChangeDetectorRef, Component, ElementRef, EventEmitter, inject, Output, signal, viewChild, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GhoPager, GhoPageEvent } from '../ui/pager';
import { GhoTableDataSource } from '../ui/data-source';
import { GhoPop } from '../ui/pop';

export interface LookupItem {
  i: string;
  t: string;
}

/** Header patient search: type name or phone, Enter, pick a result to open the patient. */
@Component({
  selector: 'gho-search-input',
  templateUrl: './search-input.component.html',
  styleUrls: ['./search-input.component.scss'],
  imports: [FormsModule, GhoIcon, GhoSpinner, GhoPager, GhoPop],
})
export class GHOSearchInput {
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly row = input<any>([]);
  readonly placeholder = input('Search patient name or phone');

  isOpen = signal(false);
  loading = signal(false);
  items: LookupItem[] = [];
  selectedId?: number;
  selectedText = '';
  ds: any[] = [];
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  value: string = '';
  selectedRow: any = 0;
  cols: string[] = [];
  dataSource = new GhoTableDataSource<any>([]);
  active = -1;
  panelWidth = 640;
  private router = inject(Router);
  private box = viewChild<ElementRef<HTMLElement>>('box');


  constructor(private cdr: ChangeDetectorRef) {
    this.dataSource.paginator = { pageIndex: 0, pageSize: 10 };
  }

  openPanel() {
    if (!this.value.trim()) return;
    this.panelWidth = Math.min(window.innerWidth - 16, Math.max(this.box()?.nativeElement.offsetWidth ?? 0, 640));
    this.isOpen.set(true);
    this.loadData();
  }

  clear() {
    const row = this.row();
    row['v'] = null;
    row['txt'] = '';
    this.itemchanged.emit(row);
    this.cdr.detectChanges();
  }

  closePanel() {
    this.isOpen.set(false);
  }

  onRowClick(row: any): void {
    const patientId = String(row?.ID ?? row?.[Object.keys(row)[0]] ?? '');
    if (!patientId) return;
    sessionStorage.setItem('patientId', patientId);
    this.router.navigate(['/patients'], { queryParams: { patientId } });
    this.closePanel();
  }

  sortBy(col: string) {
    const s = this.dataSource.sort;
    const direction = s?.active !== col ? 'asc' : s.direction === 'asc' ? 'desc' : s.direction === 'desc' ? '' : 'asc';
    this.dataSource.sort = { active: col, direction };
    this.dataSource.paginator!.pageIndex = 0;
    this.dataSource.version++;
  }

  sortIcon(col: string): string {
    const s = this.dataSource.sort;
    if (s?.active !== col || !s.direction) return 'unfold_more';
    return s.direction === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  onPage(e: GhoPageEvent) {
    this.dataSource.paginator = { pageIndex: e.pageIndex, pageSize: e.pageSize };
    this.active = -1;
  }

  /** Enter searches; arrows move through results; Escape closes. */
  onKey(e: KeyboardEvent) {
    const rows = this.dataSource.pageData;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (this.isOpen() && this.active >= 0 && rows[this.active]) this.onRowClick(rows[this.active]);
      else this.openPanel();
    } else if (e.key === 'ArrowDown' && this.isOpen()) {
      e.preventDefault(); this.active = Math.min(rows.length - 1, this.active + 1);
    } else if (e.key === 'ArrowUp' && this.isOpen()) {
      e.preventDefault(); this.active = Math.max(0, this.active - 1);
    } else if (e.key === 'Escape') {
      this.closePanel();
    }
  }

  loadData() {
    if (this.value.length == 0) return;
    this.ds = [];
    this.dataSource.data = [];
    this.dataSource.paginator = { pageIndex: 0, pageSize: this.dataSource.paginator?.pageSize ?? 10 };
    this.active = -1;
    this.loading.set(true);
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.value.trim() });
    this.tv.push({ T: 'c10', V: '100' });
    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.loading.set(false);
          this.srv.openDialog(this.row()?.['n'] || 'Search', 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data?.[0] ?? [];
          this.cols = this.ds.length > 0 ? Object.keys(this.ds[0]).slice(1) : [];
          this.dataSource.data = this.ds;
          this.loading.set(false);
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog(this.row()?.['n'] || 'Search', 'w', this.res.Info);
          this.loading.set(false);
        }
      });
  }

  clearSearch() {
    this.value = '';
    this.isOpen.set(false);
    this.loading.set(false);
    this.ds = [];
    this.dataSource.data = [];
    this.cols = [];
    this.selectedRow = 0;
    this.cdr.detectChanges();
  }
}
