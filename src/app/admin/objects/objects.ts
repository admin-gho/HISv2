import { ChangeDetectorRef, Component, EventEmitter, inject, Input, OnChanges, OnInit, Output, signal, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { form } from '@angular/forms/signals';
import { GhoGrid } from '../../core/controls/ui/grid';
import { GhoLoadError } from '../../core/controls/ui/load-error';
@Component({
  selector: 'db-objects',
  templateUrl: 'objects.html',
  styles: ['.db-head { height: auto; flex-wrap: wrap; gap: 12px 24px; } .db-field { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }'],
  imports: [ReactiveFormsModule, FormsModule, CommonModule, GhoGrid, GhoLoadError],
})
export class DBObjects implements OnInit {
  srv = inject(GHOService);
  userid: string = '';
  pw: string = '';
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  hide: boolean = true;
  easylogin: string = 'Y';
  ds: Object[][] = [];
  o: string = '***';
  readonly cols = signal<string[]>([]);
  readonly rows = signal<any[]>([]);
  readonly filter = signal('');
  /** Why the list could not be loaded; '' = it worked. */
  readonly loadError = signal('');
  newobjname: string = '';
  @Output() DBObjectClicked = new EventEmitter<any[] | null>();

  isEdit: string = 'N';
  key: string = '0';
  selectedRow: number = 0;

  data() {
    this.tv = [];
    this.tv.push({ T: 'c10', V: '1' });
    if (this.newobjname != '') {
      this.tv.push({ T: 'dk1', V: this.newobjname.trim() });
      this.tv.push({ T: 'c10', V: '101' });
    }

    this.loadError.set('');
    this.srv
      .getdata('prxadmin', this.tv)
      .pipe(
        catchError((err) => {
          if (!this.rows().length) this.loadError.set('Check the connection and try again.');
          this.srv.openDialog('DB Objects', 'w', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data[0];
          this.cols.set(Object.keys(this.ds[0] ?? {}).slice(1));
          this.rows.set(this.ds);
          if (this.newobjname != '') {
            this.srv.openDialog('DB-Objects', 'w', this.res.Info);
          }
        } else {
          if (!this.rows().length) this.loadError.set(r.Info || 'The server did not return the list.');
          this.srv.openDialog('DB-Objects', 'w', this.res.Info);
        }
      });
  }

  addobject() {
    this.data();
  }

  ngOnInit() {
    this.data();
  }

  onRowClick(r: any) {
    let selectedRows: any[] = [];
    selectedRows.push({ ...r });

    this.DBObjectClicked.emit(selectedRows);
  }

}
