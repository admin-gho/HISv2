import { ChangeDetectorRef, Component, EventEmitter, inject, OnInit, Output, SimpleChanges, signal, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoGrid } from '../../core/controls/ui/grid';
@Component({
  selector: 'app_object',
  templateUrl: 'appobject.html',
  imports: [CommonModule, ReactiveFormsModule, FormsModule, GhoIcon, GhoGrid],
})
export class AppObject implements OnInit {
  constructor(private cdr: ChangeDetectorRef) { }
  srv = inject(GHOService);
  readonly key = input<string>('0');
  obj: Object[] = [];
  objrow: [] = [];

  ds: [] = [];
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  isObjEdit: boolean = false;
  isdtlEdit: boolean = false;
  hide: boolean = true;
  easylogin: string = 'Y';
  objdtl: Object[] = [];
  showEdit: boolean = false;
  readonly objs = signal<any[]>([]);
  readonly rows = signal<any[]>([]);
  readonly filter = signal('');
  row: { [key: string]: any } = {};
  readonly cols = signal<string[]>([]);
  @Output() DBObjectDtlClicked = new EventEmitter<any[] | null>();
  isEdit: string = 'N';
  selectedRow: number = 0;
  AppObjectID: string = '0';

  copyobj() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.objrow['AppObjectID']});
    this.tv.push({ T: 'c10', V: '11' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('App Object copy- Edit', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
           this.objs.set(r.Data[0]);
          this.objdtl = [];
          if (r.Data[0].length > 0) {
            this.AppObjectID = r.Data[0][0]['AppObjectID'];
            this.getdtl();
            this.cdr.detectChanges();
          }
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App Object -> copy', 'w', this.res.Info);
        }
      });
  }

  getobjdtl(v:any)
  {
    this.AppObjectID = v;
    this.getdtl();
  }

  add() { }
  editobj(r: any) {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: r['AppObjectID'] });
    this.tv.push({ T: 'c10', V: '7' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('App Object - Edit', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.objrow = r.Data[0][0];
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App Object -> Edit', 'w', this.res.Info);
        }
      });

    this.isObjEdit = true;
  }

  editobjclose() {
    this.isObjEdit = false;
  }

  saveobj() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.objrow['AppObjectID'] });
    this.tv.push({ T: 'c1', V: this.objrow['ObjectTitle'] ?? '' });
    this.tv.push({ T: 'c2', V: this.objrow['Tag'] ?? '' });
    this.tv.push({ T: 'c3', V: this.objrow['ListOrderBy'] ?? '2' });
    this.tv.push({ T: 'c4', V: this.objrow['Dir'] ?? 'ASC' });
    this.tv.push({ T: 'c5', V: this.objrow['WhereClause'] ?? '' });
    this.tv.push({ T: 'c6', V: this.objrow['CustomPreview'] ?? '' });
    this.tv.push({ T: 'c10', V: '9' });

    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('App Object ', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.srv.openDialog('App Object ', 's', this.res.Info);
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App Object ', 'w', this.res.Info);
        }
      });
  }

  saveobjdtl() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.ds['AppObjectDetailID'] });
    this.tv.push({ T: 'c1', V: JSON.stringify(this.ds) });
    this.tv.push({ T: 'c10', V: '10' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Object Detail', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.cdr.detectChanges();
          this.srv.openDialog('Object Detail', 's', this.res.Info);
        } else {
          this.srv.openDialog('Object Detail', 'w', this.res.Info);
        }
      });
  }

  ngOnInit() {
    //this.getdtl();
  }
  getobj() {
    this.tv = [];
    this.rows.set([]);
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c10', V: '4' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('App Object', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.objs.set(r.Data[0]);
          this.objdtl = [];
          if (r.Data[0].length > 0) {
            this.AppObjectID = r.Data[0][0]['AppObjectID'];
            this.getdtl();
            this.cdr.detectChanges();
          }
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App Object', 'w', this.res.Info);
        }
      });
  }

  createobj() {
    this.tv = [];
    this.rows.set([]);
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c10', V: '20' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('App Object-Create->refresh (20)', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.getobj();
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App Object-Create-> refresh (20)', 'w', this.res.Info);
        }
      });
  }

  getdtl() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.AppObjectID });
    this.tv.push({ T: 'c10', V: '5' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('APP Object Dtl', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.objdtl = r.Data[0];
          this.cols.set(Object.keys(this.objdtl[0] ?? {}).slice(1));
          this.rows.set(this.objdtl);
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('App-ObjectDtl', 'w', this.res.Info);
        }
      });
  }

  getdtlbyid(id: any) {
    this.ds = [];
    this.tv = [];
    this.tv.push({ T: 'dk1', V: id });
    this.tv.push({ T: 'c10', V: '6' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Object Detail', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data[0][0];
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Object Detail', 'w', this.res.Info);
        }
      });
  }

  refreshDbobj() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c11', V: '8' });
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

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['key']) {
      if (changes['key'].currentValue != undefined && changes['key'].currentValue !== null) {
        if (changes['key'].currentValue != changes['key'].previousValue) {
          this.getobj();
          this.cdr.detectChanges();
        }
      }
    }
  }

  onRowClick(r: any) {
    let selectedRows: any[] = [];
    this.row = r;
    this.getdtlbyid(r['AppObjectDetailID']);
    this.isdtlEdit = true;
  }

    
}
