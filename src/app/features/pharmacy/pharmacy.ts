import { ChangeDetectorRef, Component, inject, input, viewChild } from '@angular/core';
import { ghoresult, tags } from '../../model/ghomodel';
import { Router } from '@angular/router';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { OrderDetails } from './pharmacy-order-details/pharmacy-order-details';
import { RXSchedule } from './rxschedule/rxschedule';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoTab, GhoTabLabel, GhoTabs } from '../../core/controls/ui';

@Component({
  standalone: true,
  selector: 'pharmacy',
  imports: [GhoIcon, CommonModule, OrderDetails, RXSchedule, GhoTabs, GhoTab, GhoTabLabel],
  templateUrl: `./pharmacy.html`,
  styleUrls: ['./pharmacy.css'],
})

export class Pharmacy {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) { }
  idx: number = 0;
  patientid: string = '0';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  visitDate = new Date();
  isPharmacyOrder: boolean = false;
  pharmacyOrderID: string = '0';
  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(Number(year), Number(month) - 1, Number(day));

    this.visitDate = selectedDate;
  }

  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  // viewPharmacyDetails(row: any): void {
  //   this.pharmacyOrderID = row.toString();
  //   this.isPharmacyOrder = true;
  // }
  viewPharmacyDetails(row: any): void {
    this.pharmacyOrderID = row.toString();
    this.idx = 1;
    this.cdr.detectChanges();
  }
}
