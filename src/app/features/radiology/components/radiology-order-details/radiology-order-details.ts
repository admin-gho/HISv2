import { ChangeDetectorRef, Component, inject, input, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../services/utilities';
import { ghoresult, tags } from '../../../../model/ghomodel';
import { Payments } from "../../../../core/controls/payment/payment";
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../../core/controls/ui/tabs';

@Component({
    standalone: true,
    selector: 'radiology-order-details',
    imports: [GhoIcon, CommonModule, Payments, GhoTabs, GhoTab, GhoTabLabel],
    templateUrl: `./radiology-order-details.html`,
    styleUrls: ['./radiology-order-details.css']
})
export class RadiologyOrderDetails {

    constructor( private cdr: ChangeDetectorRef ) { }
    idx: number = 0;
    patientid: string = '0';
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    visitDate = new Date();

}
