import { ChangeDetectorRef, Component, inject, input, signal, viewChild } from '@angular/core';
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
  selector: 'prx-testcatelog',
  imports: [GhoIcon, CommonModule, GHODataWindow, GHODataTable],
  templateUrl: `labtesttype.html`,
  styleUrl: '../../schedule.css'
})
export class LabTestType {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) { }
  idx: number = 0;
  testcatelogid: string = '0';
  isEdit: boolean = false;
  editds: [] = [];
  editoj = viewChild<GHODataWindow>('editoj');
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  id: string = "0"
  ds = signal<any[]>([]);
  summary = signal<any[]>([]);
  filter = signal<any[]>([]);
  filtersummarycolumns: string[] = ['Specimen', 'Status'];
  filtertext = signal<string>('');

  rowclicked(v: string) {
    this.id = v;
    this.isEdit = true;
  }

  setfilter(t: string, v: string) {
    this.filtertext.set(v);
  }
  async testlistclicked(k: string) {
    this.testcatelogid = k;
    this.openedit("testcatalog", "Test Catalog", k)
  }

  openedit(t: string, ti: string, k: any): void {
    this.editoj()?.retrievedata(t, ti, k.toString(), this.testcatelogid);
    this.isEdit = true;
  }
  onSaveSuccess(d: any) {
    this.isEdit = false;
    switch (d[1]) {
      case 'billcode':
        this.testlistclicked(this.testcatelogid);
        break;
      default:
        break;
    }
  }
}
