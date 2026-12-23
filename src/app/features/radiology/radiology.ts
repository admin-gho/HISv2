import { ChangeDetectorRef, Component, inject, input, viewChild } from '@angular/core';
import { ghoresult, tags } from '../../model/ghomodel';
import { Router } from '@angular/router';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { GhoDatePickerComponent } from '../../core/controls/calendar/gho-date-picker';
import { RadiologyOrderDetails } from './components/radiology-order-details/radiology-order-details';
import { LabOrder } from '../laboratory/order-lab-test/laborder';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../core/controls/ui/tabs';

@Component({
    standalone: true,
    selector: 'radiology',
    imports: [
      GhoIcon, GhoTabs, GhoTab, GhoTabLabel, CommonModule, GhoDatePickerComponent, LabOrder,
      RadiologyOrderDetails
    ],
    templateUrl: `./radiology.html`,
    styleUrls: ['./radiology.css']
})
export class Radiology {
    private router = inject(Router);
    constructor( private cdr: ChangeDetectorRef, private route: ActivatedRoute ) { }
    idx: number = 0;
    patientid: string = '0';
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    visitDate = new Date();
    islaborder:boolean=false;
    islabtest: boolean = false;
  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    this.visitDate = selectedDate;
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }
    viewLabOrderDetails(){
    this.islabtest=true;
  }












}
