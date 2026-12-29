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
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab } from '../../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'laboratory-order-details',
  imports: [CommonModule, FormsModule, GhoIcon, Payments, GhoTabs, GhoTab, LabResultEntery, ShareComponent, PrintLabResult],
  templateUrl: './laboratory-order-details.html',
  styleUrls: ['./laboratory-order-details.css'],
})
export class LaboratoryOrderDetails implements OnChanges, OnDestroy {
  constructor(private cdr: ChangeDetectorRef) { }

  readonly labOrderID = model<string>();

  @ViewChild('pdfFrame')
  pdfFrame?: ElementRef<HTMLIFrameElement>;

  patientid = '0';

  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  private sanitizer = inject(DomSanitizer);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  visitDate = new Date();
  idx = 0;
  laborderid = '0';
  dhdr: any = {};
  ddtl: any[] = [];
  tstdtl: any[] = [];
  rpthdr: any = {};
  outs: any[] = [];
  outdtl: any = null;
  isShare: boolean = false;
  isPrintLabOrder: boolean = false;
  islabResult: boolean = false;
  payhandle = 0;
  editingRdl: number | null = null;
  private originalValue = '';
  outselected: string = '';
  labStatus = 'Pending';
  isLoading: boolean = false;
  private orderRequestId = 0;

  selectedTest: any = null;
  reportUrl: SafeResourceUrl | null = null;
  reportOriginalUrl = '';
  pdfLoading = false;
  pdfDownloading = false;
  pdfError = '';

  private pdfBlob: Blob | null = null;
  private blobUrl = '';

  get hasPdf(): boolean {
    return !!this.reportUrl;
  }



  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['labOrderID']) {
      return;
    }
    const currentValue = changes['labOrderID'].currentValue;
    this.selectedTest = null;
    this.clearPdf();
    this.dhdr = {};
    this.ddtl = [];
    this.outs = [];
    this.rpthdr = {};
    this.tstdtl = [];
    this.outdtl = null;
    this.labStatus = 'Pending';

    if (
      currentValue !== undefined &&
      currentValue !== null &&
      currentValue !== '' &&
      String(currentValue) !== '0'
    ) {
      this.labOrderID.set(String(currentValue));
      this.get();
    } else {
      this.labOrderID.set('0');
      this.isLoading = false;
    }

    this.cdr.detectChanges();
  }


  ngOnDestroy(): void {
    this.clearPdf();
  }


  private updateLabStatus(): void {
    const rawStatus =
      this.dhdr?.Status ??
      this.dhdr?.LabStatus ??
      this.dhdr?.OrderStatus ??
      '';

    const status = String(rawStatus).trim().toLowerCase();

    if (status === 'completed') {
      this.labStatus = 'Completed';
      return;
    }

    if (status === 'pending') {
      this.labStatus = 'Pending';
      return;
    }

    const tests = this.ddtl ?? [];
    if (
      tests.length > 0 &&
      tests.every((test: any) =>
        test?.done === true ||
        test?.done === 1 ||
        test?.done === '1'
      )
    ) {
      this.labStatus = 'Completed';
    } else {
      this.labStatus = 'Pending';
    }
  }


  private clearPdf(): void {
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
    }

    this.blobUrl = '';
    this.pdfBlob = null;
    this.reportUrl = null;
    this.reportOriginalUrl = '';
    this.pdfError = '';
    this.pdfLoading = false;
    this.pdfDownloading = false;
  }


  openIndividualTestResult(test: any): void {
    this.loadIndividualTestResult(test);
  }

  loadIndividualTestResult(test: any): void {
    this.selectedTest = test;
    this.clearPdf();
    this.pdfLoading = true;
    this.cdr.detectChanges();
    const requestTags: tags[] = [
      { T: 'dk1', V: String(test['ID']) },
      { T: 'c1', V: '1' },
      { T: 'c2', V: String(test['inh'] ?? '') },
      { T: 'c10', V: '8' },
    ];

    this.srv
      .getdata('dworder', requestTags)
      .pipe(
        catchError((error) => {
          console.error(
            'Unable to load laboratory report:',
            error
          );
          this.pdfError =
            'Unable to load the laboratory report.';

          return of(null);
        }),
        finalize(() => {
          this.pdfLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe((r: any) => {
        if (!r) {
          return;
        }
        this.res = r;
        if (r.Status !== 1) {
          this.pdfError =
            r.Info || 'Unable to load the laboratory report.';
          this.srv.openDialog(
            'Lab Test',
            'w',
            this.pdfError
          );
          this.cdr.detectChanges();
          return;
        }

        this.rpthdr = r.Data?.[0]?.[0] ?? {};
        this.tstdtl = r.Data?.[1] ?? [];
        const reportDetails = r.Data?.[2]?.[0] ?? null;
        this.outdtl = reportDetails;
        const url =
          reportDetails?.Url ??
          reportDetails?.url ??
          '';
        if (!url) {
          this.pdfError =
            'No PDF report is available for this test.';
          this.cdr.detectChanges();
          return;
        }

        this.setInlinePdfUrl(String(url));
        this.cdr.detectChanges();
      });
  }


  private setInlinePdfUrl(url: string): void {
    try {
      const parsedUrl = new URL(url);

      if (parsedUrl.protocol !== 'https:') {
        this.pdfError = 'The report URL is not a secure HTTPS URL.';
        return;
      }
      this.reportOriginalUrl = parsedUrl.href;
      const viewerUrl = `${parsedUrl.href}#toolbar=0&navpanes=0&scrollbar=0`;
      this.reportUrl =
        this.sanitizer.bypassSecurityTrustResourceUrl(viewerUrl);
      this.pdfError = '';
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Invalid laboratory report URL:', error);
      this.pdfError = 'The laboratory report URL is invalid.';
    }
  }


  printResult(): void {
    const frame = this.pdfFrame?.nativeElement;
    if (frame?.contentWindow) {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        return;
      } catch (error) {
        console.warn(
          'Could not print from the PDF frame:',
          error
        );
      }
    }

    const url = this.blobUrl || this.reportOriginalUrl;
    if (!url) {
      return;
    }

    const printWindow = window.open(url, '_blank');
    if (!printWindow) {
      this.srv.openDialog(
        'Lab Test',
        'w',
        'Allow pop-ups to print the laboratory report.'
      );
    }
  }



  async downloadReport(): Promise<void> {
    const url = this.reportOriginalUrl;
    if (!url || this.pdfDownloading) {
      return;
    }
    this.pdfDownloading = true;
    this.cdr.detectChanges();
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`PDF download failed: ${response.status}`);
      }
      const blob = await response.blob();
      if (!blob.size) {
        throw new Error('The PDF file is empty.');
      }
      const temporaryUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeTestName = String(
        this.selectedTest?.TestName || 'laboratory-report'
      ).replace(/[\\/:*?"<>|]/g, '-');

      link.href = temporaryUrl;
      link.download = `${safeTestName}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(temporaryUrl), 1000);
    } catch (error) {
      console.error('Unable to download PDF:', error);
      const opened = window.open(url, '_blank');

      if (!opened) {
        this.srv.openDialog(
          'Lab Test',
          'w',
          'Automatic download failed. Allow pop-ups or check the report URL.'
        );
      }
    } finally {
      this.pdfDownloading = false;
      this.cdr.detectChanges();
    }
  }

  startEdit(row: any): void {
    this.editingRdl = row.rdl;
    this.originalValue = row.result;
  }

  saveEdit(row: any, newValue: string): void {
    row.result = newValue;
    this.editingRdl = null;
    this.cdr.detectChanges();
  }

  cancelEdit(row: any): void {
    row.result = this.originalValue;
    this.editingRdl = null;
    this.cdr.detectChanges();
  }

  createBill(): void {
    this.tv = [
      { T: 'dk1', V: this.labOrderID() },
      { T: 'c10', V: '5' },
    ];

    this.srv
      .getdata('acct', this.tv)
      .pipe(
        catchError((error) => {
          console.error('Unable to create bill:', error);

          this.srv.openDialog(
            'Lab Test',
            'e',
            'Unable to create the bill.'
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
          this.dhdr['BillID'] =
            r.Data?.[0]?.[0]?.['id'] ?? '0';
          this.payhandle = Math.floor(
            Math.random() * 1000000
          );
        } else {
          this.srv.openDialog(
            'Lab Test',
            'w',
            r.Info || 'Unable to create the bill.'
          );
        }

        this.cdr.detectChanges();
      });
  }

  getdtl(v: string, isout: string): void {
    this.outdtl = null;
    this.selectedTest = null;
    this.clearPdf();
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

  showUnits = true;
  showNormalRange = true;
  showIsAbnormal = false;
  showResultInNum = false;

  /** Columns shown, for the full-width group rows. */
  get columnCount(): number {
    return 2 + [this.showUnits, this.showNormalRange, this.showIsAbnormal, this.showResultInNum].filter(Boolean).length;
  }


  get(): void {
    const requestId = ++this.orderRequestId;
    this.isLoading = true;
    this.dhdr = {};
    this.ddtl = [];
    this.outs = [];
    this.rpthdr = {};
    this.tstdtl = [];
    this.outdtl = null;
    this.selectedTest = null;
    this.clearPdf();
    this.labStatus = 'Pending';
    this.tv = [
      { T: 'dk1', V: this.labOrderID() },
      { T: 'c10', V: '8' },
    ];

    this.cdr.detectChanges();

    this.srv
      .getdata('dworder', this.tv)
      .pipe(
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
        if (requestId !== this.orderRequestId || !r) {
          return;
        }

        this.res = r;

        if (r.Status === 1) {
          this.dhdr = r.Data?.[0]?.[0] ?? {};
          this.ddtl = r.Data?.[1] ?? [];
          this.outs = r.Data?.[2] ?? [];

          this.updateLabStatus();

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

  get image(): string {
    if (this.dhdr?.patImg) {
      return this.dhdr.patImg;
    }

    return this.dhdr?.Gender === 'Male'
      ? 'male.png'
      : 'female.png';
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
