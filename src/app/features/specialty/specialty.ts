import { Component, inject, OnInit, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';

import { GHODataTable } from '../../core/controls/table/table';
import { GHOUtitity } from '../../services/utilities';
import { GHOService } from '../../services/ghosrvs';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { ghoresult, tags } from '../../model/ghomodel';
import { GhoIcon } from '../../core/controls/ui/icon';

@Component({
  selector: 'specialty',
  standalone: true,
  imports: [CommonModule, GhoIcon, GHODataTable, GHODataWindow],
  templateUrl: './specialty.html',
  styleUrls: ['./specialty.css'],
})
export class Specialty implements OnInit {
  idx: number = 0;
  patientid: string = '0';
  editkey: string = '0';
  edittag: string = '';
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
  handle: number = 0;

  ngOnInit(): void {
    this.handle = Math.floor(Math.random() * 100000);
  }

  openedit(t: string, ti: string, k: any): void {
    this.editoj()?.retrievedata(t, ti, k.toString(), this.patientid);

    this.isEdit = true;
    this.edittitle = ti;
  }

  specialtylistclicked(k: string): void {
    this.patientid = k;
  }

  onSaveSuccess(d: any): void {
    this.isEdit = false;
    switch (d[1]) {
      case 'specialty':
       this.handle = Math.floor(Math.random() * 100000);
        break;
      default:
        break;
    }
  }
}
