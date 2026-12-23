import { ChangeDetectorRef, Component, inject, input, viewChild } from '@angular/core';
import { ghoresult, tags } from '../../model/ghomodel';
import { Router } from '@angular/router';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { LaboratoryOrderDetails } from './laboratory-order-details/laboratory-order-details';
import { catchError } from 'rxjs';
import { LabOrder } from './order-lab-test/laborder';
import { LabSchedule } from './labschedule/labschedule';
import { RadiologyBooking } from '../radiology/radiology-booking/radiology-booking';
import { ExternalRadiologyTest } from '../radiology/external-radiology-booking/external-radiology-test';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'laboratory',
  imports: [GhoIcon, GhoTabs, GhoTab, GhoTabLabel, CommonModule, LaboratoryOrderDetails, LabOrder, LabSchedule, RadiologyBooking, ExternalRadiologyTest],
  templateUrl: `./laboratory.html`,
  styleUrls: ['./laboratory.css']
})
export class Laboratory {
  private router = inject(Router);
  constructor(private cdr: ChangeDetectorRef, private route: ActivatedRoute) { }
  idx: number = 0;
  patientid: string = '0';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  visitDate = new Date();
  islaborder: boolean = false;
  islabtest: boolean = false;
  isaddorder: boolean = false;
  isaddRadiologyorder: boolean = false;
  laborderid: string = "0"
  handle: number = 0;
  radiologyOrderHandle: number = 0;
  dhdr: [] = [];
  ddtl: [] = [];
  schedule = viewChild(LabSchedule);
  onDateSelected(date: string) {
    const [month, day, year] = date.split('/');
    const selectedDate = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );
    this.visitDate = selectedDate;
  }

  addLaborder() {
    this.handle = Math.floor(Math.random() * 10000);
    this.isaddorder = true;
  }

  addRadiologyOrder(): void {
    this.radiologyOrderHandle = Math.floor(Math.random() * 10000);
    this.isaddRadiologyorder = true;
  }

  vieworderDetails(e: any) {
    this.laborderid = e
    this.idx = 1;
    this.cdr.detectChanges();

    // this.islabtest=true;
  }


  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }


  closeAddOrder(): void {
    this.isaddorder = false;
    this.schedule()?.loadLabOrders();
    this.cdr.detectChanges();
  }


  closeRadiologyOrder(): void {
    this.isaddRadiologyorder = false;
    this.schedule()?.loadLabOrders();
    this.cdr.detectChanges();
  }

}
