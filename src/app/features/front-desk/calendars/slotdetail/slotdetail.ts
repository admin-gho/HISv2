import {  ChangeDetectorRef,Component,EventEmitter,inject,Input,OnInit,Output,signal,} from '@angular/core';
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
  @Input() row: any[] = [];
  @Input() standalone: boolean = false;
  @Input() ds: any[] = [];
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
    if (this.standalone) {
      this.row = [{ d: '', i: '0', l: '0', n: '', r: '1', t: '3', txt: '', v: '' }];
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
    if (willOpen && this.ds.length === 0) {
      this.loadData();
    }
  }

  settext(): string {
    if (this.row['l'] === 1) {
      this.row['txt'] = this.row['d'] === 'true' ? 'Yes' : 'No';
    }
    if (this.row['txt'] == '') {
      this.row['txt'] = this.row['d'];
    }
    return this.row['txt'];
  }
  clear() {
    this.row['v'] = null;
    this.row['txt'] = '';
    this.itemchanged.emit(this.row);
    this.cdr.detectChanges;
  }


  closePanel() {
    this.isOpen.set(false);
  }

  loadData() {
    if (this.standalone) {
      return;
    }
  }
}
