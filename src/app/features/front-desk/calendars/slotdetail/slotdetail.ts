import { ChangeDetectorRef, Component, EventEmitter, inject, OnInit, Output, signal, input, model } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../services/utilities';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoPop } from '../../../../core/controls/ui/pop';
export interface LookupItem {
  i: string;
  t: string;
}
@Component({
  selector: 'prx-slotdetail',
  templateUrl: './slotdetail.html',
  styleUrls: ['./slotdetail.scss'],
  imports: [GhoIcon, GhoPop],
})
export class PRXSlotDetail implements OnInit {
  constructor(private cdr: ChangeDetectorRef) {}
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly row = model<any[]>([]);
  readonly standalone = input<boolean>(false);
  readonly ds = input<any[]>([]);
  isOpen = signal(false);
  loading = signal(false);
  items: LookupItem[] = [];
  selectedId?: number;
  selectedText = '';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  ngOnInit() {
    if (this.standalone()) {
      this.row.set([{ d: '', i: '0', l: '0', n: '', r: '1', t: '3', txt: '', v: '' }]);
    }
    this.cdr.markForCheck();
    this.cdr.detectChanges();
  }

  selectItem(v:any)
  {
    //
  }
  openPanel() {
    const willOpen = !this.isOpen();
    this.isOpen.set(willOpen);
    if (willOpen && this.ds().length === 0) {
      this.loadData();
    }
  }

  settext(): string {
    const row = this.row();
    if (row['l'] === 1) {
      row['txt'] = row['d'] === 'true' ? 'Yes' : 'No';
    }
    if (row['txt'] == '') {
      row['txt'] = row['d'];
    }
    return row['txt'];
  }
  clear() {
    const row = this.row();
    row['v'] = null;
    row['txt'] = '';
    this.itemchanged.emit(row);
    this.cdr.detectChanges;
  }


  closePanel() {
    this.isOpen.set(false);
  }

  loadData() {
    if (this.standalone()) {
      return;
    }
  }
}
