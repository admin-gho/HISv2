import { ChangeDetectorRef, Component, EventEmitter, inject, OnChanges, OnInit, Output, signal, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, throwError } from 'rxjs';
import { tags, ghoresult } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoGrid } from '../../core/controls/ui/grid';


  export interface SelectItem {
  id: number;
  text: string;
}

@Component({
  selector: 'db-objectdtl',
  templateUrl: 'objectdtl.html',
  imports: [CommonModule, ReactiveFormsModule, FormsModule, GhoIcon, GhoGrid],
})
export class DBObjectsDtl implements OnInit {
  constructor(private cdr: ChangeDetectorRef) {}
  srv = inject(GHOService);
  readonly key = input<string>('0');
  readonly tname = input<string>('');

  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  hide: boolean = true;
  easylogin: string = 'Y';
  ds: Object[] = [];
  o: string = '***';
  showEdit:boolean=false;
  readonly cols = signal<string[]>([]);
  readonly rows = signal<any[]>([]);
  readonly filter = signal('');
  row: { [key: string]: any } = {};
  AppDBObjectDetailID:string="0"
  @Output() DBObjectDtlClicked = new EventEmitter<any[] | null>();
  isEdit: string = 'N';
  editds:[]=[];
  selectedRow: number = 0;
  editkey:string="0";
  dsinputs:[]=[];
  
    
  ngOnInit() {
  }

    addcompute()
  {
    this.editkey = "0";
    this.datadetail()
    this.cdr.detectChanges();
  }

  onRowClick(r: any) {
    this.editkey = r["ID"]
    this.datadetail();
    
    /* 
    let selectedRows: any[] = [];
    this.row = r;
    this.DBObjectDtlClicked.emit(selectedRows);
    this.showEdit = true;
     */
  }


  data() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c9', V: 'Y' });
    this.tv.push({ T: 'c10', V: '2' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('DB ObjectDtl', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data[0];
          this.cols.set(Object.keys(this.ds[0] ?? {}));
          this.rows.set(this.ds);
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('DB-ObjectDtl', 'w', this.res.Info);
        }
      });
  }

  save() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.editds["ID"] });
    this.tv.push({ T: 'dk2', V: this.key()});
    this.tv.push({ T: 'c1', V: this.editds["DefaultValue"]??'' });
    this.tv.push({ T: 'c2', V: this.editds["Label"]??'' });
    this.tv.push({ T: 'c3', V: this.editds["InputType"]??'' });
    this.tv.push({ T: 'c4', V: this.editds["SortOrder"] ??''});
    this.tv.push({ T: 'c5', V: this.editds["InputSize"] ??'0'});
    this.tv.push({ T: 'c10', V: '3' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('DB ObjectDtl', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.srv.openDialog('DB-ObjectDtl', 'w', this.res.Info);
          this.showEdit=false;
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('DB-ObjectDtl', 'w', this.res.Info);
        }
      });
  }
compareInputType(a: any, b: any): boolean {
  return a != null && b != null && a.toString() === b.toString();
}
  datadetail() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.editkey });
    this.tv.push({ T: 'c10', V: '2' });
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('DB ObjectDtl', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.cdr.detectChanges();
          this.editds = r.Data[0][0];
          
          this.dsinputs= r.Data[1];
          this.showEdit = true;
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('DB-ObjectDtl', 'w', this.res.Info);
        }
      });
  }


  ngOnChanges(changes: SimpleChanges): void {
    if (changes['key']) {
      if (changes['key'].currentValue != undefined && changes['key'].currentValue !== null) {
        if (changes['key'].currentValue != changes['key'].previousValue) {
          this.data();
          this.cdr.detectChanges();
        }
      }
    }
  }

}
