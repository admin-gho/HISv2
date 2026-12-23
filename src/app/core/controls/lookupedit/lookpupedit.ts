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

/**
 * Free text with suggestions. row.v = the text (typed or picked).
 * Suggestions come from a comma list in row.txt, otherwise from getdata('dst', dk1 = row.i, c10 = 99).
 */
@Component({
  selector: 'prx-lookupedit',
  templateUrl: './lookupedit.html',
  styleUrls: ['./lookupedit.scss'],
  imports: [GhoIcon, GhoSpinner, GhoPop],
})
export class PRXLookUpEdit implements OnInit {
  constructor(private cdr: ChangeDetectorRef) {}
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly row = model<any>([]);
  readonly standalone = input<boolean>(false);
  readonly ds = input<any[]>([]);

  isOpen = signal(false);
  loading = signal(false);
  query = signal('');
  active = signal(-1);
  panelWidth = 240;
  items: LookupItem[] = [];
  selectedId?: number;
  selectedText = '';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  private list = linkedSignal<any[]>(() => this.ds() ?? []);
  private field = viewChild<ElementRef<HTMLElement>>('field');
  private input = viewChild<ElementRef<HTMLInputElement>>('input');

  /** Suggestions that match what is typed. */
  shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    const all = this.list();
    return q ? all.filter((x) => String(x?.['t'] ?? '').toLowerCase().includes(q)) : all;
  });


  ngOnInit() {
    if (this.standalone()) {
      this.row.set([{ d: '', i: '0', l: '0', n: '', r: '1', t: '3', txt: '', v: '' }]);
    }
    this.cdr.markForCheck();
  }

  get text(): string {
    const row = this.row();
    return row?.['v'] ? row['v'] : (row?.['d'] ?? '');
  }

  get hasValue(): boolean {
    const v = this.row()?.['v'];
    return v != null && String(v).length > 0;
  }

  openPanel() {
    const willOpen = !this.isOpen();
    if (willOpen) {
      this.panelWidth = Math.max(200, this.field()?.nativeElement.offsetWidth ?? 240);
      this.query.set('');
      this.active.set(-1);
    }
    this.isOpen.set(willOpen);
    if (willOpen && this.list().length === 0) {
      this.loadData();
    }
  }

  clear(e?: Event) {
    const row = this.row();
    e?.stopPropagation();
    row['v'] = null;
    this.itemchanged.emit(row);
    this.input()?.nativeElement.focus();
    this.cdr.detectChanges();
  }

  /** Typing keeps the text and narrows the suggestions. */
  typed(v: string) {
    const row = this.row();
    row['v'] = v;
    this.query.set(v);
    this.active.set(-1);
    if (!this.isOpen()) this.openPanel(), this.query.set(v);
    this.itemchanged.emit(row);
  }

  selectItem(item: any) {
    const row = this.row();
    row['v'] = item['t'];
    this.isOpen.set(false);
    this.itemchanged.emit(row);
    this.input()?.nativeElement.focus();
    this.cdr.detectChanges();
  }

  closePanel() {
    this.isOpen.set(false);
  }

  onKey(e: KeyboardEvent) {
    const n = this.shown().length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!this.isOpen()) { this.openPanel(); return; }
      this.active.set(Math.min(n - 1, this.active() + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.active.set(Math.max(0, this.active() - 1));
    } else if (e.key === 'Enter' && this.isOpen() && this.active() >= 0 && n) {
      e.preventDefault();
      this.selectItem(this.shown()[this.active()]);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      this.closePanel();
    }
    setTimeout(() => document.querySelector('.dd-opt.active')?.scrollIntoView({ block: 'nearest' }), 0);
  }

  loadData() {
    const txt = String(this.row()['txt'] ?? '');
    if (txt.trim().length > 2) {
      this.list.set(txt.split(',').map((val, index) => ({
        i: index + 1,
        t: val.split("'").join('').trim(),
      })));
      return;
    }

    this.loading.set(true);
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
        } else {
          this.srv.openDialog(this.row()['n'], 'w', this.res.Info);
          this.loading.set(false);
        }
      });
  }
}
