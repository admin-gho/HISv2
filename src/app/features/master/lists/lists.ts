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
  selector: 'prx-lists',
  imports: [GhoIcon, CommonModule, GHODataWindow, GHODataTable],
  templateUrl: `lists.html`,
})
export class AppLists implements OnInit {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) {}
  idx: number = 0;
  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
  applistid: string = '0';
  editkey: string = '0';
  edittag: string = '';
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

  async applistclicked(k: string) {
    this.applistid = k;
    this.openedit("applists","List Master", k)
  }

  populatetestcatalogpreview(p: [][]) {
    this.dspat = p[0];
    this.cdr.detectChanges();
  }

  openedit(t: string, ti: string, k: any): void {
    this.editoj()?.retrievedata(t, ti, k.toString(), this.applistid);
    this.isEdit = true;
    this.edittitle = ti;
  }
  onSaveSuccess(d: any) {
    this.isEdit = false;

    switch (d[1]) {
      case 'listid':
        this.applistclicked(this.applistid);
        break;
      default:
        break;
    }
  }
}
