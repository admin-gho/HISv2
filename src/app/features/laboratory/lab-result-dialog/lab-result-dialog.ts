import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import {
  DomSanitizer,
  SafeResourceUrl,
} from '@angular/platform-browser';

import { GHOService } from '../../../services/ghosrvs';
import { ghoresult, tags } from '../../../model/ghomodel';

import { catchError, finalize, of } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDialogRef, GHO_DIALOG_DATA } from '../../../core/controls/ui/dialog';

const ALLOWED_REPORT_HOST =
  'aabind-extlab-report.s3.us-east-1.amazonaws.com';

@Component({
  selector: 'app-lab-result-dialog',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './lab-result-dialog.html',
  styleUrls: ['./lab-result-dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabResultDialog implements OnInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly srv = inject(GHOService);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('pdfFrame')
  pdfFrame?: ElementRef<HTMLIFrameElement>;

  res: ghoresult = new ghoresult();

  loading = false; // API call in progress
  pdfLoading = false; // PDF download in progress
  errorMessage = '';

  rpthdr: any = {};
  results: any[] = [];
  outdtl: any = null;

  reportUrl: SafeResourceUrl | null = null;
  reportOriginalUrl = '';

  // Same-origin copy of the PDF. Only available when S3 CORS allows the fetch.
  // With a blob the iframe can be printed directly; without it we fall back
  // to the browser's own PDF toolbar and "open in new tab".
  private pdfBlob: Blob | null = null;
  private blobUrl: string | null = null;

  displayedColumns: string[] = [
    'result',
    'units',
    'normalRange',
    'isAbnormal',
  ];

  constructor(
    @Inject(GHO_DIALOG_DATA)
    public data: {
      test: any;
      labOrderID: string;
      labReportInfo: any;
    },
    private dialogRef: GhoDialogRef<LabResultDialog>,
  ) {}

  ngOnInit(): void {
    this.loadResult();
  }

  ngOnDestroy(): void {
    this.releaseBlob();
  }

  // True while anything is still loading.
  get busy(): boolean {
    return this.loading || this.pdfLoading;
  }

  // Load the lab result and external PDF URL.
  loadResult(): void {
    const test = this.data?.test;

    if (!test?.ID) {
      this.errorMessage = 'Test information is unavailable.';
      this.cdr.markForCheck();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.reportUrl = null;
    this.reportOriginalUrl = '';
    this.outdtl = null;
    this.releaseBlob();

    const tv: tags[] = [
      { T: 'dk1', V: String(test.ID) },
      { T: 'c1', V: '1' },
      { T: 'c2', V: String(test.inh ?? '') },
      { T: 'c10', V: '8' },
    ];

    this.srv
      .getdata('dworder', tv)
      .pipe(
        catchError((err) => {
          console.error('Lab result API error:', err);

          this.errorMessage = 'Unable to load this test result.';
          this.srv.openDialog('Lab Test', 'e', this.errorMessage);

          return of(null);
        }),
        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (r: any) => {
          if (!r) {
            return;
          }

          this.res = r;

          if (r?.Status != 1) {
            this.errorMessage =
              r?.Info || 'No result information found.';
            this.cdr.markForCheck();
            return;
          }

          this.rpthdr = r.Data?.[0]?.[0] ?? {};
          this.results = r.Data?.[1] ?? [];

          // External laboratory report information.
          this.outdtl = r.Data?.[2]?.[0] ?? null;

          this.setReportUrl();

          if (!this.reportOriginalUrl) {
            this.errorMessage =
              'Laboratory report PDF is unavailable.';
          }

          this.cdr.markForCheck();
        },
      });
  }

  // Validate the URL, then try to load the PDF as a same-origin blob.
  private setReportUrl(): void {
    this.releaseBlob();
    this.reportUrl = null;
    this.reportOriginalUrl = '';

    const url = this.outdtl?.Url;

    if (typeof url !== 'string' || !url.trim()) {
      return;
    }

    try {
      const parsedUrl = new URL(url.trim());

      // Only allow HTTPS URLs from the expected S3 host.
      if (
        parsedUrl.protocol !== 'https:' ||
        parsedUrl.hostname !== ALLOWED_REPORT_HOST
      ) {
        console.error('Invalid lab report URL:', url);
        return;
      }

      this.reportOriginalUrl = parsedUrl.href;
      void this.loadPdfBlob();
    } catch (error) {
      console.error('Unable to parse lab report URL:', error);
    }
  }

  private async loadPdfBlob(): Promise<void> {
    this.pdfLoading = true;
    this.cdr.markForCheck();

    try {
      const response = await fetch(this.reportOriginalUrl);

      if (!response.ok) {
        throw new Error(
          `PDF fetch failed with status ${response.status}`,
        );
      }

      const blob = await response.blob();

      if (blob.size === 0) {
        throw new Error('The PDF is empty.');
      }

      this.pdfBlob = new Blob([blob], { type: 'application/pdf' });
      this.blobUrl = URL.createObjectURL(this.pdfBlob);

      // Same-origin blob: hide the viewer toolbar, our buttons handle it.
      this.reportUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        `${this.blobUrl}#toolbar=0&navpanes=0`,
      );
    } catch (error) {
      // Most likely missing CORS on S3. Show the remote PDF with the
      // browser's own toolbar enabled so the user can still print/download.
      console.warn(
        'PDF blob unavailable (check S3 CORS). Using viewer toolbar fallback.',
        error,
      );

      this.pdfBlob = null;
      this.blobUrl = null;

      this.reportUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        `${this.reportOriginalUrl}#navpanes=0`,
      );
    } finally {
      this.pdfLoading = false;
      this.cdr.markForCheck();
    }
  }

  private releaseBlob(): void {
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
    }
    this.blobUrl = null;
    this.pdfBlob = null;
  }

  // Print the PDF. Direct print when same-origin, otherwise open a new tab.
  printResult(): void {
    if (this.busy || !this.reportUrl) {
      this.srv.openDialog(
        'Lab Result',
        'w',
        'The laboratory report is not ready to print.',
      );
      return;
    }

    // Cross-origin PDF: the browser blocks iframe printing, so skip the
    // attempt and open the PDF in a new tab where Ctrl+P / the toolbar works.
    if (!this.blobUrl) {
      this.openReportInNewTab();
      return;
    }

    const frame = this.pdfFrame?.nativeElement;

    if (!frame) {
      this.openReportInNewTab();
      return;
    }

    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch (error) {
      console.error('Unable to print lab report:', error);
      this.openReportInNewTab();
    }
  }

  private openReportInNewTab(): void {
    const target = this.blobUrl ?? this.reportOriginalUrl;

    if (!target) {
      this.srv.openDialog(
        'Lab Result',
        'e',
        'Unable to open the report for printing.',
      );
      return;
    }

    const win = window.open(target, '_blank', 'noopener');

    if (!win) {
      this.srv.openDialog(
        'Lab Result',
        'w',
        'The browser blocked the new tab. Allow pop-ups for this site, or use the print icon in the PDF viewer.',
      );
    }
  }

  // Download the PDF, reusing the blob when available.
  async downloadReport(): Promise<void> {
    if (this.busy || !this.reportOriginalUrl) {
      this.srv.openDialog(
        'Lab Result',
        'w',
        'The laboratory report is not ready to download.',
      );
      return;
    }

    try {
      let blob = this.pdfBlob;

      if (!blob) {
        const response = await fetch(this.reportOriginalUrl);

        if (!response.ok) {
          throw new Error(
            `PDF download failed with status ${response.status}`,
          );
        }

        blob = await response.blob();

        if (blob.size === 0) {
          throw new Error('The downloaded PDF is empty.');
        }
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = this.getPdfFileName();

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Unable to download lab report:', error);
      this.openReportInNewTab();
    }
  }

  private getPdfFileName(): string {
    try {
      const url = new URL(this.reportOriginalUrl);
      const fileName = url.pathname.split('/').pop();

      return fileName?.toLowerCase().endsWith('.pdf')
        ? fileName
        : 'laboratory-report.pdf';
    } catch {
      return 'laboratory-report.pdf';
    }
  }

  close(): void {
    this.dialogRef.close();
  }

  get testName(): string {
    return this.data?.test?.TestName || 'Lab Test Result';
  }

  get patientName(): string {
    return this.data?.labReportInfo?.Patient || '-';
  }

  get orderId(): string {
    return this.data?.labOrderID || '-';
  }

  get resultCount(): number {
    return this.results.filter((row) => !row.ishead).length;
  }
}