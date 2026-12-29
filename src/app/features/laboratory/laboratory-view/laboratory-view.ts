
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  input, model
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DomSanitizer,
  SafeResourceUrl,
} from '@angular/platform-browser';


import { catchError, finalize, of } from 'rxjs';

import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { Payments } from '../../../core/controls/payment/payment';
import { LabResultEntery } from '../lab-result-entery/lab-result-entery';
import { ShareComponent } from '../../../core/controls/share/share';
import { PrintLabResult } from '../print-lab-result/print-lab-result';
import { LabSchedule } from '../labschedule/labschedule';
import { PatientInfoVerical } from '../../patients/patient-info-vertical/patient-info-vertical';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab } from '../../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'laboratory-view',
  imports: [CommonModule, FormsModule, GhoIcon, GhoTabs, GhoTab, LabSchedule, PatientInfoVerical, PrintLabResult],
  templateUrl: './laboratory-view.html',
  styleUrls: ['./laboratory-view.css'],
})
export class LaboratoryView {

  addLaborder() {
    throw new Error('Method not implemented.');
  }
  constructor(private cdr: ChangeDetectorRef) { }
  readonly labOrderID = model<string>("0");
  @ViewChild('pdfFrame')
  pdfFrame?: ElementRef<HTMLIFrameElement>;
  patientid: string = '0';
  idx: number = 0;
  laborderid = '0';
  displayedColumns = ['TestName', 'LabStatus', 'SampleNo',  'InHouse'];

  vieworderDetails(e: any) {
    this.labOrderID.set(e)
    this.get();
  }

  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  private sanitizer = inject(DomSanitizer);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  dhdr: [] = [];
  ddtl: any[] = [];
  tstdtl: any[] = [];
  drname: string = "";
  drphone: string = "";
  rpthdr: any = {};
  outs: any[] = [];
  outdtl: any = null;
  isShare = false;
  isPrintLabOrder = false;
  islabResult = false;
  payhandle = 0;
  editingRdl: number | null = null;
  private originalValue = '';
  outselected = '';
  labStatus = 'Pending';
  isLoading = false;
  private orderRequestId = 0;
  // Inline PDF state
  selectedTest: any = null;
  reportUrl: SafeResourceUrl | null = null;
  reportOriginalUrl = '';

  private pdfBlob: Blob | null = null;
  private blobUrl = '';

  get hasPdf(): boolean {
    return !!this.reportUrl;
  }


  get(): void {
    const requestId = ++this.orderRequestId;
    this.isLoading = true;
    this.dhdr = [];
    this.ddtl = [];
    this.outs = [];
    this.rpthdr = {};
    this.tstdtl = [];
    this.outdtl = null;
    this.selectedTest = null;
    this.labStatus = 'Pending';
    this.tv = [
      { T: 'dk1', V: this.labOrderID() },
      // { T: 'c1', V: '7' },
      { T: 'c10', V: '8' },
    ];

    this.srv.getdata('dworder', this.tv).pipe(
        catchError((error) => {
          console.error('Unable to load laboratory order:', error);

          if (requestId === this.orderRequestId) {
            this.srv.openDialog(
              'Lab Test',
              'e',
              'Unable to load the laboratory order.'
            );
          }
          return of(null);
        }),
        finalize(() => {
          if (requestId === this.orderRequestId) {
            this.isLoading = false;
            this.cdr.detectChanges();
          }
        })
      )
      .subscribe((r: any) => {
        if (r.Status === 1) {
          this.idx = 1;
          this.dhdr = r.Data?.[0]?.[0] ?? {};
          this.patientid = this.dhdr["p"]
          this.drname = this.dhdr["Doctor"]
          this.drphone = this.dhdr["DoctorPhone"]
          this.ddtl = r.Data[1];
          this.cdr.detectChanges();
          this.payhandle = Math.floor(Math.random() * 1000000);
        } else {
          this.srv.openDialog(
            'Lab Test',
            'w',
            r.Info || 'Unable to load the laboratory order.'
          );
        }
        this.cdr.detectChanges();
        this.cdr.markForCheck();
      });
  }

  getdtl(v: string, isout: string): void {
    this.outdtl = null;
    this.selectedTest = null;

    this.tv = [
      { T: 'dk1', V: v },
      { T: 'c1', V: '1' },
      { T: 'c2', V: isout },
      { T: 'c10', V: '8' },
    ];

    this.srv
      .getdata('dworder', this.tv)
      .pipe(
        catchError((error) => {
          console.error('Unable to load test details:', error);

          this.srv.openDialog(
            'Lab Test',
            'e',
            'Unable to load test details.'
          );

          return of(null);
        })
      )
      .subscribe((r: any) => {
        if (!r) {
          return;
        }

        this.res = r;

        if (r.Status === 1) {
          this.rpthdr = r.Data?.[0]?.[0] ?? {};
          this.tstdtl = r.Data?.[1] ?? [];

          if (this.rpthdr?.['inh'] == 0) {
            this.outdtl = r.Data?.[2]?.[0] ?? null;
          }

          this.cdr.detectChanges();
          this.cdr.markForCheck();
        } else {
          this.srv.openDialog(
            'Lab Test',
            'w',
            r.Info || 'Unable to load test details.'
          );
        }
      });
  }



  enterResult(): void {
    this.islabResult = true;
  }

  openShareDetails(): void {
    this.isShare = true;
  }

  openPrintLabOrder(): void {
    this.isPrintLabOrder = true;
  }
}
