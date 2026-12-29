import { ChangeDetectorRef, Component, ElementRef, EventEmitter, inject, OnInit, Output, computed, signal, viewChild, input, model, linkedSignal } from '@angular/core';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GhoPop } from '../ui/pop';

export interface LookupItem {
  i: string;
  t: string;
}

/** Pick one item from a list. row.v = item id, row.txt = item text. */
@Component({
  selector: 'prx-lookup',
  templateUrl: './lookup.html',
  styleUrls: ['./lookup.scss'],
  imports: [GhoIcon, GhoSpinner, GhoPop],
})
export class PRXLookUp implements OnInit {
  constructor(private cdr: ChangeDetectorRef) {}
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly row = model<any>([]);
  readonly standalone = input<boolean>(false);
  readonly ds = input<any[]>([]);

  isOpen = signal(false);
  loading = signal(false);
  filter = signal('');
  active = signal(0);
  panelWidth = 240;
  items: LookupItem[] = [];
  selectedId?: number;
  selectedText = '';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  private list = linkedSignal<any[]>(() => this.ds() ?? []);
  private host = viewChild<ElementRef<HTMLElement>>('field');
  private searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');

  /** Items shown in the panel after the search filter. */
  shown = computed(() => {
    const q = this.filter().trim().toLowerCase();
    const all = this.list();
    return q ? all.filter((x) => String(x?.['t'] ?? '').toLowerCase().includes(q)) : all;
  });
  /** Search box only when the list is long enough to need it. */
  searchable = computed(() => this.list().length > 7 || this.filter() !== '');


  ngOnInit() {
    if (this.standalone()) {
      this.row.set([{ d: '', i: '0', l: '0', n: '', r: '1', t: '3', txt: '', v: '' }]);
    }
    this.cdr.markForCheck();
  }

  get hasValue(): boolean {
    const v = this.row()?.['v'];
    return v != null && String(v).length > 0;
  }

  get label(): string {
    const row = this.row();
    return row?.['txt'] !== '' && row?.['txt'] != null ? row['txt'] : this.settext();
  }

  isSelected(t: any): boolean {
    return this.hasValue && String(t?.['i']) === String(this.row()['v']);
  }

  openPanel() {
    const willOpen = !this.isOpen();
    if (willOpen) {
      this.panelWidth = Math.max(200, this.host()?.nativeElement.offsetWidth ?? 240);
      this.filter.set('');
      const at = this.list().findIndex((x) => this.isSelected(x));
      this.active.set(at < 0 ? 0 : at);
    }
    this.isOpen.set(willOpen);
    if (willOpen && this.list().length === 0) {
      this.loadData();
    }
    if (willOpen) setTimeout(() => this.searchBox()?.nativeElement.focus(), 0);
  }

  settext(): string {
    const row = this.row();
    if (!row) return '';
    if (row['l'] === 1) {
      row['txt'] = row['d'] === 'true' ? 'Yes' : 'No';
    }
    if (row['txt'] == '' || row['txt'] == null) {
      row['txt'] = row['d'] ?? '';
    }
    return row['txt'];
  }

  clear(e?: Event) {
    const row = this.row();
    e?.stopPropagation();
    row['v'] = null;
    row['txt'] = '';
    this.itemchanged.emit(row);
    this.cdr.detectChanges();
  }

  selectItem(item: any) {
    const row = this.row();
    row['v'] = item['i'];
    row['txt'] = item['t'];
    this.isOpen.set(false);
    this.itemchanged.emit(row);
    this.host()?.nativeElement.focus();
    this.cdr.detectChanges();
  }

  closePanel() {
    this.isOpen.set(false);
  }

  setFilter(v: string) {
    this.filter.set(v);
    this.active.set(0);
  }

  /** Arrow keys, Enter, Escape on the field or search box. */
  onKey(e: KeyboardEvent) {
    // printable key on the field: start filtering
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.target !== this.searchBox()?.nativeElement) {
      if (!this.isOpen()) this.openPanel();
      this.setFilter(this.filter() + e.key);
      e.preventDefault();
      setTimeout(() => this.searchBox()?.nativeElement.focus(), 0);
      return;
    }
    const n = this.shown().length;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!this.isOpen()) { this.openPanel(); return; }
        this.active.set(Math.min(n - 1, this.active() + 1));
        this.scrollActive();
        break;
      case 'ArrowUp':
        e.preventDefault();
        this.active.set(Math.max(0, this.active() - 1));
        this.scrollActive();
        break;
      case 'Enter':
        e.preventDefault();
        if (!this.isOpen()) { this.openPanel(); return; }
        if (n) this.selectItem(this.shown()[this.active()]);
        break;
      case 'Escape':
        if (this.isOpen()) { e.preventDefault(); this.closePanel(); this.host()?.nativeElement.focus(); }
        break;
    }
  }

  private scrollActive() {
    setTimeout(() => document.querySelector('.dd-opt.active')?.scrollIntoView({ block: 'nearest' }), 0);
  }

  private useItems() {
    this.list.set([...this.items]);
    this.loading.set(false);
    this.cdr.detectChanges();
  }

  loadData() {
    if (this.standalone()) {
      return;
    }
    this.loading.set(true);
    this.items = [];
    const name = String(this.row()['n'] ?? '').toLowerCase();

    if (name == 'gender') {
      this.items.push({ i: 'M', t: 'Male' }, { i: 'F', t: 'Female' }, { i: 'U', t: 'Unknown' });
      return this.useItems();
    }
    if (name == 'start ampm' || name == 'end ampm') {
      this.items.push({ i: 'AM', t: 'AM' }, { i: 'PM', t: 'PM' });
      return this.useItems();
    }
    if (name == 'product type') {
      this.items.push({ i: 'MED', t: 'MED' }, { i: 'LAB', t: 'LAB' });
      return this.useItems();
    }
    if (name == 'order status') {
      this.items.push(
        { i: '1', t: 'Draft' }, { i: '2', t: 'Active' }, { i: '3', t: 'Finalized' }, { i: '4', t: 'Cancelled' },
        { i: '4', t: 'Accepted' }, { i: '4', t: 'Completed' },
      );
      return this.useItems();
    }
    if (name == 'medicine status') {
      this.items.push({ i: '1', t: 'Pending' }, { i: '2', t: 'Dispensed' }, { i: '3', t: 'Cancelled' });
      return this.useItems();
    }
    if (name.includes('hour')) {
      for (let h = 1; h <= 12; h++) {
        this.items.push({ i: h.toString().padStart(2, '0') + ':00', t: h.toString() });
      }
      return this.useItems();
    }
    if (name.includes('day')) {
      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].forEach((d, k) =>
        this.items.push({ i: String(k + 1), t: d }),
      );
      return this.useItems();
    }
    if (
      name.includes('flag') ||
      name.includes('active') ||
      String(this.row()['txt'] ?? '').toLowerCase() == 'yes' ||
      String(this.row()['l'] ?? '').toLowerCase() == '1'
    ) {
      this.items.push({ i: '1', t: 'Yes' }, { i: '0', t: 'No' });
      return this.useItems();
    }

    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.row()['i'] });
    this.tv.push({ T: 'c10', V: '99' });
    this.srv
      .getdata('dst', this.tv)
      .pipe(
        catchError((err) => {
          this.loading.set(false);
          this.srv.openDialog(this.row()['n'], 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.list.set((r.Data != null && r.Data.length > 0 ? r.Data[0] : []) ?? []);
          this.loading.set(false);
          this.cdr.detectChanges();
          if (this.isOpen()) setTimeout(() => this.searchBox()?.nativeElement.focus(), 0);
        } else {
          this.srv.openDialog(this.row()['n'], 'w', this.res.Info);
          this.loading.set(false);
        }
      });
  }
}
