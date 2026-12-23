import { ChangeDetectorRef, Component, inject, input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { OrderDetails } from '../order-details/order-details';
import { HomeCareSchedule } from '../homecareschedule/homecareschedule';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'homecare-booking',
  imports: [GhoIcon, CommonModule, OrderDetails, GhoTabs, GhoTab, GhoTabLabel, HomeCareSchedule],
  templateUrl: `./booking.html`,
  styleUrls: [`./booking.scss`]
})
export class HomecareBooking implements OnInit {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private srv = inject(GHOService);

  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });

  tenantId: string = '2';
  bookingid: string | null = null;
  idx = 0;

  isBookingDetails = false;

  generalPhysicians: any[] = [];

  tv: tags[] = [];
  tableHandle: number = 0;

  ngOnInit(): void {
    this.getServices();
  }

  getServices(): void {
    this.tv = [
      { T: 'dk1', V: 'a02b52ea27e144d4b53699245f2a0167' },
      { T: 'c1', V: this.tenantId },
      { T: 'c10', V: '2' }
    ];

    this.srv.getdata('homecare', this.tv).subscribe({
      next: (r) => {
        this.generalPhysicians = r.Data?.[0] || [];
        this.cdr.detectChanges();
      }
    });
  }

onServiceSelected(k: any): void {
  if (k == null || k === 'xx') {
    this.bookingid = null;
    return;
  }

  this.bookingid = String(k);
  this.idx = 1;

  this.cdr.detectChanges();
}

  openServiceEdit(k: any): void {
    this.bookingid = (k === 'xx') ? null : k;
    this.isBookingDetails = true;

    this.cdr.detectChanges();
  }

  closeDetailPane(): void {
    this.isBookingDetails = false;
    this.bookingid = null;

    this.cdr.detectChanges();
  }
}