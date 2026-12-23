import { ChangeDetectorRef, Component, inject, input, OnInit, viewChild } from '@angular/core';
import { ghoresult, tags } from '../../../model/ghomodel';
import { Router } from '@angular/router';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { CommonModule } from '@angular/common';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { ActivatedRoute } from '@angular/router';
import { GHODataTable } from "../../../core/controls/table/table";
import { GhoIcon } from '../../../core/controls/ui/icon';
@Component({
  standalone: true,
  selector: 'prx-billcode',
  imports: [GhoIcon, CommonModule, GHODataWindow, GHODataTable],
  templateUrl: `billcode.html`,
})
export class Billcode implements OnInit {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {}
  idx: number = 0;
  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
  billcodeid: string = '0';
  editkey: string = '0';
  edittag: string = '';
  allergykey: string = '0';
  inskey: string = '0';
  visitkey: string = '0';
  isEdit: boolean = false;
  edittitle: string = '';
  edikey: string = '';
  editds: [] = [];
  dspat: [] = [];
  editoj = viewChild<GHODataWindow>('editoj');
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  ngOnInit() {
    this.isEdit = false;
  }

  async billcodelistclicked(k: string) {
    this.billcodeid = k;
    this.openedit("billcode","Bill Code", k)
    /* await this.utl.view(this.billcodeid, 'billcode').subscribe({
      next: (r) => {
        this.dspat = r[0][0] ?? [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.dspat = [];
        this.cdr.detectChanges();
      },
    });
    this.cdr.detectChanges(); */
  }

  populatebillcodepreview(p: [][]) {
    this.dspat = p[0];
    this.cdr.detectChanges();
  }

  openedit(t: string, ti: string, k: any): void {
    this.editoj()?.retrievedata(t, ti, k.toString(), this.billcodeid);
    this.isEdit = true;
    this.edittitle = ti;
  }
  onSaveSuccess(d: any) {
    this.isEdit = false;

    switch (d[1]) {
      case 'billcode':
        this.billcodelistclicked(this.billcodeid);
        break;
      default:
        break;
    }
  }
}
