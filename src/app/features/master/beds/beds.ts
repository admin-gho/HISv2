import { ChangeDetectorRef, Component, inject, input, OnInit, signal, viewChild } from '@angular/core';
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
    selector: 'prx-beds',
    imports: [GhoIcon, CommonModule, GHODataTable, GHODataWindow],
    templateUrl: `beds.html`,
    styleUrl: '../../schedule.css'
})
export class Beds implements OnInit {
    private router = inject(Router);
    constructor(
        private cdr: ChangeDetectorRef,
        private route: ActivatedRoute,
    ) { }
    idx: number = 0;
    moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
    id: string = '0';
    editkey: string = '0';
    edittag: string = '';
    allergykey: string = '0';
    summary = signal<any[]>([]);
    filter = signal<any[]>([]);
    filtersummarycolumns: string[] = ['Bed Type'];
    filtertext = signal<string>('');
    isEdit: boolean = false;
    edittitle: string = '';
    edikey: string = '';
    ds: [] = [];
    editoj = viewChild<GHODataWindow>('editoj');
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    ngOnInit() {
        this.isEdit = false;
    }

    

  setfilter(t: string, v: string) {
    this.filtertext.set(v);
  }

    async listclicked(k: string) {
        this.id = k;
        this.openedit("beds", "Beds", k)
    }

    populatebillcodepreview(p: [][]) {
        this.ds = p[0];
        this.cdr.detectChanges();
    }

    openedit(t: string, ti: string, k: any): void {
        this.editoj()?.retrievedata(t, ti, k.toString(), this.id);
        this.isEdit = true;
        this.edittitle = ti;
    }
    onSaveSuccess(d: any) {
        this.isEdit = false;
        switch (d[1]) {
            case 'beds':
                this.listclicked(this.id);
                break;
            default:
                break;
        }
    }
}
