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
    selector: 'prx-locations',
    imports: [GhoIcon, CommonModule, GHODataTable, GHODataWindow],
    template: `<div class="page">
        <div class="azure-card">
            <header class="gho-card-header page-header">
            <span>Locations</span>
            </header>
            <div class="p10">
            <gho-table
                id="bed"
                tag="locations"
                title="Locations"
                [isdetail]="false"
                (addnew)="id='0'; openedit('locations', 'Locations', 'xx')"
                (rowclicked)="listclicked($event)"
            >
            </gho-table>
            </div>
        </div>
        </div>

        <div class="azure-blade" [class.open]="isEdit">
        <div class="azure-header edit-header">
            <span class="gho-label">{{ edittitle }}</span>
            <button type="button" class="gho-icon-btn" aria-label="Close" (click)="isEdit = false"><gho-icon>close</gho-icon></button>
        </div>
        <div class="blade-content">
            <gho-dw #editoj (closeedit)="isEdit = false" (saveSuccess)="onSaveSuccess($event)"> </gho-dw>
        </div>
        </div>`,
})
export class Locations implements OnInit {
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
    inskey: string = '0';
    visitkey: string = '0';
    isEdit: boolean = false;
    edittitle: string = '';
    ds: [] = [];
    editoj = viewChild<GHODataWindow>('editoj');
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    ngOnInit() {
        this.isEdit = false;
    }

    async listclicked(k: string) {
        this.id = k;
        this.openedit("locations", "locations", k)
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
            case 'locations':
                this.listclicked(this.id);
                break;
            default:
                break;
        }
    }
}
