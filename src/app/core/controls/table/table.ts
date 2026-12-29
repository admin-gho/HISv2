import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  viewChild,
  input, model
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { GHODataWindow } from '../datawindow/datawindow';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GhoPager, GhoPageEvent } from '../ui/pager';
import { GhoTableDataSource } from '../ui/data-source';
import { GhoLoadError } from '../ui/load-error';
@Component({
  selector: 'gho-table',
  standalone: true,
  imports: [FormsModule, CommonModule, GHODataWindow, GhoIcon, GhoSpinner, GhoPager, GhoLoadError],
  providers: [DatePipe],
  templateUrl: `./table.html`,
  styleUrl: './table.scss'
})
export class GHODataTable implements OnInit, OnChanges, AfterViewInit {
  constructor(private cdr: ChangeDetectorRef, private datePipe: DatePipe) { }
  readonly rows = input<any[]>([]);
  readonly title = input<string>('');
  readonly tag = input<string>('');
  readonly c10 = input<string>('0');
  readonly key = model<string>('0');
  readonly datevalue = model<string>('');
  readonly summarycolumn = input<string>('');
  readonly filtersummarycolumns = input<string[]>(undefined);
  readonly filtertext = model<string>('');
  readonly detailkey = input<string>('0');
  readonly handle = model<number>(0);
  readonly perpagecount = input<number>(15);
  readonly rowselector = input<boolean>(true);
  readonly dataoninit = input<boolean>(true);
  readonly showtitle = input<boolean>(true);
  readonly hideactions = input<boolean>(false);
  readonly isdetail = input<boolean>(false);
  readonly allowadd = input<boolean>(false);
  readonly allowrem = input<boolean>(true);
  readonly rowonclick = input<boolean>(false);
  readonly hidepagesize = input<boolean>(false);
  readonly criteriarequired = input<boolean>(true);
  readonly arg = model<tags[]>([]);
  readonly ds = model<[][]>([]);
  readonly criteriads = model<[][]>([]);
  @Output() rowclicked = new EventEmitter<any>();
  @Output() searchclicked = new EventEmitter<string | null>();
  @Output() addnew = new EventEmitter();
  @Output() postretrieve = new EventEmitter<any>();
  @Output() onsummary = new EventEmitter<any>();
  @Output() onfilter = new EventEmitter<any>();
  readonly externaldata = input<boolean>(false);
  @Output() refreshrequested = new EventEmitter<void>();
  @Output() clear = new EventEmitter<void>();
  utl = inject(GHOUtitity);
  isEdit: boolean = false;
  selectedRow: any = 0;
  srv = inject(GHOService);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  cols: string[] = [];
  numcols:string[]=[];
  dataSource = new GhoTableDataSource<any>([]);
  /** Page state (same members the app used on MatPaginator: pageIndex, pageSize, firstPage()). */
  paginator: any = { pageIndex: 0, pageSize: 15, firstPage: () => { this.paginator.pageIndex = 0; } };
  /** Sort state: { active: column, direction: 'asc' | 'desc' | '' }. */
  sort: any = { active: '', direction: '' };
  crta = viewChild<GHODataWindow>('criteria'); // signal
  loading: boolean = false;

  async ngOnInit() {
    this.paginator.pageSize = this.perpagecount() || 15;
    if (this.isdetail() && this.detailkey() == '') {
      return;
    }
    if (this.dataoninit()) {
      await this.get();
    }
  }

  /** The last load failed (shown instead of "No records yet"). */
  failed = false;

  isNumericCol(col: string) { return this.numcols.includes(col); }

  async setdatevaluetocriteria() {
    this.datevalue.set(this.datePipe.transform(this.datevalue(), 'MM/dd/yyyy')?.toString() ?? '');

    if (this.criteriads() && this.datevalue().length > 7) {
      let idx = 0;
      for (let i = 0; i < this.criteriads().length; i++) {
        this.criteriads()[i]["v"] = null;
        if ((this.criteriads()[i]["t"] == "13" || this.criteriads()[i]["t"] == "4") && idx == 0) {
          idx = i
          this.criteriads()[i]["d"] = this.datevalue();
          this.criteriads()[i]["v"] = this.datevalue();
        }
      }
      this.handle.set(Math.random() * 8467);
      this.cdr.detectChanges();
      await this.get();
    }

  }
  async get() {
    const isdetail = this.isdetail();
    const detailkey = this.detailkey();
    if (
      isdetail &&
      (detailkey == undefined ||
        detailkey == null ||
        detailkey == '' ||
        detailkey == '0')
    ) {
      this.ds.set([]);
      this.criteriads.set([]);
      return;
    }
    if (this.key() == undefined || this.key() == null || this.key() == '') {
      this.ds.set([]);
      this.criteriads.set([]);
      return;
    }
    if (isdetail) {
      this.key.set(detailkey);
    }
    let ct = this.crta()?.getmodified() ?? '';
    this.loading = true;
    this.failed = false;
    this.filtertext.set("");
    await (
      await this.utl.list(this.key(), this.tag(), ct)
    ).subscribe({
      next: (r) => {
        this.ds.set(r[0] ?? []);
        if (r.length > 1) {
          this.criteriads.set(r[1]);
          this.handle.set(Math.random());
          this.loading = false;
          this.cdr.detectChanges();
        }
        this.assigntabledata();
        if (this.postretrieve.observed) {
          this.postretrieve.emit(this.ds());
        }
      },
      error: () => {
        this.failed = true;
        this.ds.set([]);
        this.criteriads.set([]);
        this.assigntabledata();
      },
    });
  }

  summaryemit() {
    if (this.onsummary.observed && this.summarycolumn().length > 2) {
      const counts = new Map<string, number>();
      this.ds().forEach(item => {
        const t = item[this.summarycolumn()]; if (t) {
          counts.set(t, (counts.get(t) ?? 0) + 1);
        }
      });
      this.onsummary.emit(Array.from(counts, ([t, v]) => ({ t, v })));
    }
    this.filtersummaryemit();
  }


  filtersummaryemit() {
    if (this.onfilter.observed) {
      const result: { column: string; items: { value: string; count: number; }[]; }[] = [];
      if (this.filtersummarycolumns().length > 0) {
        for (const column of this.filtersummarycolumns()) {
          const counts = new Map<string, number>();

          this.dataSource.filteredData.forEach(item => {
            const value = item[column];
            if (value) { counts.set(value, (counts.get(value) ?? 0) + 1); }
          });
          const items = Array.from(counts, ([value, count]) => ({ value, count })
          ).sort((a, b) => b.count - a.count);
          result.push({ column, items });
        }
      }
      this.onfilter.emit(result);
    }
  }


  assigntabledata() {
    this.cols = [];

    if (this.ds().length > 0) {
      this.cols = Object.keys(this.ds()[0]);
      this.cols.splice(0, 1);
    }
    this.dataSource.data = this.ds();

    if (this.arg().length > 0 && this.dataSource.data.length <= 0) {
      this.srv.openDialog(this.tag(), 'w', 'No data found for the criteria');
    }

    if (this.ds().length == 0) {
      this.loading = false;
    }
    if (this.paginator) {
      this.dataSource.paginator = this.paginator;
    }
    if (this.sort) {
      this.dataSource.sort = this.sort;
    }

    this.numcols = this.cols.filter(c =>
    this.ds().some(r => r[c] != null && typeof r[c] === 'number'));

    this.cdr.markForCheck();
    this.cdr.detectChanges();
    this.loading = false;
    this.summaryemit();
  }
  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    if (changes['datevalue']) {
      await this.setdatevaluetocriteria();
    }
    if (changes['filtertext']) {
      if (this.filtertext().trim() == "All") { this.filtertext.set("") }
      this.dataSource.filter = this.filtertext().trim().toLowerCase();
      this.filtersummaryemit();
      if (this.dataSource.paginator) {
        this.dataSource.paginator.firstPage();
      }
      this.cdr.detectChanges();
    }

    if (changes['criteriads']) {
      this.handle.set(Math.random());
      this.cdr.detectChanges();
    }
    if (changes['ds']) {
      let dst = this.ds();
      this.ds.set([]);
      this.assigntabledata();
      this.ds.set(dst);
      this.assigntabledata();
      this.cdr.detectChanges();
    }
    if (changes['detailkey']) {
      if (
        changes['detailkey'].currentValue != undefined &&
        changes['detailkey'].currentValue !== null
      ) {
        if (changes['detailkey'].currentValue != changes['detailkey'].previousValue) {
          await this.get();
        }
      }
    }

    if (changes['handle']) {
      if (changes['handle'].currentValue != undefined && changes['handle'].currentValue !== null) {
        if (changes['handle'].currentValue != changes['handle'].previousValue) {
          if (this.criteriarequired()) {
            await this.get();
          }
        }
      }
    }
  }

  setloding(b: boolean) {
    if (b) {
      this.loading = true;
    } else {
      this.loading = false;
    }
  }

  async search() {
    await this.get();
  }

  addnewrecord() {
    this.addnew.emit();
  }

  closeedit(e: any) {
    this.isEdit = false;
  }

  refresh() {
    this.ds.set([]);
    this.arg.set([]);
    this.dataSource.data = [];
    this.key.set('0');
    this.ds.set([]);
    this.crta()?.refresh();
    this.clear.emit();

  }

  async refreshdata() {
  if (this.externaldata()) {
    this.refreshrequested.emit();
  } else {
    await this.get();
  }
}

  async del(r: any) {
    await this.utl.del(r['ID'], this.tag())
  }

  onRowClick(r: any) {
    if (this.rowselector()) {
      this.selectedRow = r;
    } else {
      this.selectedRow = null;
    }
    if (this.rowonclick()) {
      this.rowclicked.emit(r);
    } else {
      this.rowclicked.emit(r['ID']);
    }
  }

  filter(v: string) {
    this.filtertext.set(v);
    this.dataSource.filter = v.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
    this.filtersummaryemit();
  }

  applyFilter(event: Event) {
    const v = (event.target as HTMLInputElement).value;
    this.filter(v);

  }
  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  // ---- view helpers ----

  /** Header click: asc → desc → off. */
  sortBy(col: string) {
    if (this.sort.active !== col) { this.sort.active = col; this.sort.direction = 'asc'; }
    else this.sort.direction = this.sort.direction === 'asc' ? 'desc' : this.sort.direction === 'desc' ? '' : 'asc';
    this.paginator.firstPage();
    this.dataSource.sort = this.sort;
  }

  sortIcon(col: string): string {
    if (this.sort.active !== col || !this.sort.direction) return 'unfold_more';
    return this.sort.direction === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  ariaSort(col: string): string | null {
    if (this.sort.active !== col || !this.sort.direction) return null;
    return this.sort.direction === 'asc' ? 'ascending' : 'descending';
  }

  onPage(e: GhoPageEvent) {
    this.paginator.pageIndex = e.pageIndex;
    this.paginator.pageSize = e.pageSize;
  }

  /** Columns named like a status get a coloured pill. */
  isStatusCol(col: string): boolean {
    return /status|state/i.test(col);
  }

  pillTone(v: any): string {
    const s = String(v ?? '').toLowerCase();
    if (/(active|done|complete|paid|approved|confirmed|success|yes|dispensed|finalized|accepted|signed)/.test(s)) return 'ok';
    if (/(cancel|reject|fail|error|overdue|no.?show|inactive|stopped|void)/.test(s)) return 'bad';
    if (/(pending|draft|wait|hold|partial|due|new|scheduled|progress)/.test(s)) return 'warn';
    return 'neutral';
  }

  get filtering(): boolean {
    return (this.filtertext() ?? '').trim().length > 0;
  }

  clearFilter() {
    this.filtertext.set('');
    this.filter('');
  }

  async delRow(r: any, e: Event) {
    e.stopPropagation();
    await this.del(r);
  }
}
