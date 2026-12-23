import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs';
import { ReactiveFormsModule } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { tags, ghoresult } from '../model/ghomodel';
import { GHOService } from '../services/ghosrvs';
import { GHOUtitity } from '../services/utilities';
import { DBObjects } from './objects/objects';
import { DBObjectsDtl } from './objects/objectdtl';
import { AppObject } from './appobjects/appobject';
import { GhoIcon } from '../core/controls/ui/icon';
import { GhoTabs, GhoTab } from '../core/controls/ui/tabs';
import { GhoGrid } from '../core/controls/ui/grid';
@Component({
  selector: 'prx_admin',
  standalone: true,
  imports: [ReactiveFormsModule, GhoTabs, GhoTab, FormsModule, GhoIcon, DBObjects, CommonModule, DBObjectsDtl, AppObject, GhoGrid],
  templateUrl: `./prxadmin.html`,
})
export class PRXAdmin implements OnInit, OnChanges {
  constructor(private cdr: ChangeDetectorRef) {}
  @Output() closeedit = new EventEmitter<string | null>();
  idx: number = 0;
  tname: string = 'unknown';
  dsxx: any[] = [];
  key: string = '0';
  dso: [] = [];
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  cols: string[] = [];
  isDbObjEdit: boolean = false;
  row: { [key: string]: any } = {};
  dbobjdtl = viewChild<DBObjectsDtl>('dbobjdtl'); 

  ngOnInit() {}



  addcompute()
  {
    this.dbobjdtl()?.addcompute();
  }
  getdetl(e: any) {

    this.dsxx = e;
    if (this.dsxx.length > 0) {
      this.cols = Object.keys(this.dsxx[0]);
    }
    this.key = this.dsxx[0]['AppDBObjectID'];
    this.tname = this.dsxx[0]['ObjectName'];
    this.idx = 1;
    this.cdr.detectChanges();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dsxx']) {
      if (changes['dsxx'].currentValue != undefined && changes['ds'].currentValue !== null) {
        if (changes['dsxx'].currentValue != changes['dsxx'].previousValue) {
          this.cdr.detectChanges();
        }
      }
    }
  }

  onRowClick(r: any) {
    let selectedRows: any[] = [];
    this.row = r;
    this.isDbObjEdit = true;
  }

  close() {
    this.closeedit.emit('N');
  }
  saveDbobj() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key });

    this.tv.push({ T: 'c1', V: this.row['PrimaryKey'] });
    this.tv.push({ T: 'c2', V: this.row['KeyName'] });
    this.tv.push({ T: 'c3', V: this.row['DetailKeyName'] });
    this.tv.push({
      T: 'c4',
      V: this.row['IsActive'] == 1 || this.row['IsActive'] == true ? '1' : '0',
    });
    this.tv.push({ T: 'c5', V: this.row['DetailKeyFormula'] ?? '' });
    this.tv.push({ T: 'c10', V: '8' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('AppDbObject', 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.srv.openDialog('AppDbObject', 's', this.res.Info);
        } else {
          this.srv.openDialog('AppDbObject', 'w', this.res.Info);
        }
      });
  }

}
