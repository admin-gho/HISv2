import {
  ChangeDetectorRef,
  Component,
  Inject,
  OnChanges,
  SimpleChanges,
  inject,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../../../services/ghosrvs';
import { tags } from '../../../../../model/ghomodel';
import { finalize } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { marked } from 'marked';
import { GhoIcon } from '../../../../../core/controls/ui/icon';
import { GhoDialog, GhoDialogRef, GHO_DIALOG_DATA } from '../../../../../core/controls/ui/dialog';

@Component({
    selector: 'gho-clinical-diagnosis-dialog',
    standalone: true,
    imports: [CommonModule, GhoIcon],
    template: `
        <div class="diagnosis-dialog">
            <div class="dialog-header">
                <div class="dialog-title">
                    <gho-icon>psychology</gho-icon>
                    <h2>Clinical Diagnosis Summary</h2>
                </div>

                <button class="gho-btn gho-btn-icon"
                    type="button"
                    aria-label="Close dialog"
                    (click)="close()"
                >
                    <gho-icon>close</gho-icon>
                </button>
            </div>

            <div class="dialog-content" tabindex="0">
                <div
                    class="diagnosis-report"
                    [innerHTML]="formattedReport"
                ></div>
            </div>

            <div class="dialog-actions">
                <button class="gho-btn gho-btn-filled" type="button" (click)="close()">
                    Close
                </button>
            </div>
        </div>
    `,
    styles: [`
        .diagnosis-dialog {
            display: flex;
            flex-direction: column;
            max-height: 85vh;
            min-width: 0;
        }

        .dialog-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            padding: 18px 24px;
            border-bottom: 1px solid #e2e8f0;
        }

        .dialog-title {
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .dialog-title gho-icon {
            color: #465e97;
        }

        .dialog-title h2 {
            margin: 0;
            color: #1e293b;
            font-size: 20px;
            font-weight: 600;
        }

        .dialog-content {
            max-height: 65vh;
            overflow-y: auto;
            padding: 24px;
        }

        .diagnosis-report {
            color: #334155;
            font-size: 14px;
            line-height: 1.7;
            overflow-wrap: anywhere;
        }

        .diagnosis-report h1,
        .diagnosis-report h2,
        .diagnosis-report h3 {
            margin: 20px 0 10px;
            color: #1e3a5f;
        }

        .diagnosis-report h1:first-child,
        .diagnosis-report h2:first-child,
        .diagnosis-report h3:first-child {
            margin-top: 0;
        }

        .diagnosis-report p {
            margin: 0 0 14px;
        }

        .diagnosis-report ul,
        .diagnosis-report ol {
            margin: 8px 0 16px;
            padding-left: 24px;
        }

        .diagnosis-report li {
            margin-bottom: 8px;
        }

        .diagnosis-report strong {
            color: #1e293b;
        }

        .dialog-actions {
            display: flex;
            justify-content: flex-end;
            padding: 12px 24px 20px;
            border-top: 1px solid #e2e8f0;
        }

        @media (max-width: 600px) {
            .dialog-header {
                padding: 14px 16px;
            }

            .dialog-title h2 {
                font-size: 17px;
            }

            .dialog-content {
                padding: 16px;
            }
        }
    `]
})
export class ClinicalDiagnosisDialogComponent {
    formattedReport: string;

    constructor(
        @Inject(GHO_DIALOG_DATA) public data: { report: string },
        private dialogRef: GhoDialogRef<ClinicalDiagnosisDialogComponent>
    ) {
        this.formattedReport = marked.parse(data.report || '') as string;
    }

    close(): void {
        this.dialogRef.close();
    }
}

@Component({
    selector: 'gho-clinical-intelligence',
    standalone: true,
    imports: [CommonModule, GhoIcon],
    templateUrl: './clinical-intelligence.html',
    styleUrl: './clinical-intelligence.css'
})
export class ClinicalIntelligenceComponent implements OnChanges {
    readonly patientId = input('0');

    private http = inject(HttpClient);
    private dialog = inject(GhoDialog);
    private srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);

    diagnosisReport = '';
    diagnosisLoading = false;
    diagnosisError = '';

    readonly dateRanges = [
        { label: '7D', value: 7 },
        { label: '14D', value: 14 },
        { label: '30D', value: 30 },
        { label: '90D', value: 90 },
        { label: '1Y', value: 365 }
    ];

    selectedRange = 7;
    clinicalReport = '';
    loading = false;
    errorMessage = '';

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['patientId']) {
            const patientId = this.patientId();
            if (patientId && String(patientId) !== '0') {
                this.getClinicalIntelligence();
            } else {
                this.clinicalReport = '';
                this.errorMessage = '';
                this.loading = false;
                this.diagnosisReport = '';
                this.diagnosisError = '';
            }
        }
    }

    selectDateRange(days: number): void {
        if (this.selectedRange === days) {
            return;
        }

        this.selectedRange = days;

        const patientId = this.patientId();
        if (patientId && String(patientId) !== '0') {
            this.getClinicalIntelligence();
        }
    }

    getClinicalIntelligence(): void {
        const patientId = this.patientId();
        if (!patientId || String(patientId) === '0') {
            return;
        }

        const tv: tags[] = [
            { T: 'dk1', V: String(patientId) },
            { T: 'c1', V: String(this.selectedRange) },
            { T: 'c10', V: '100' }
        ];

        this.loading = true;
        this.errorMessage = '';

        this.srv.getdata('aiassist', tv)
            .pipe(
                finalize(() => {
                    this.loading = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe({
                next: (res: any) => {
                    if (res?.Status === 1 && res?.Data?.length > 0) {
                        const data = res.Data[0]?.[0];

                        this.clinicalReport =
                            data?.Content ??
                            data?.content ??
                            data?.msg ??
                            '';

                        if (!this.clinicalReport.trim()) {
                            this.errorMessage =
                                'No clinical intelligence report available for this period.';
                        }
                    } else {
                        this.clinicalReport = '';
                        this.errorMessage =
                            'No clinical intelligence report available for this period.';
                    }

                    this.cdr.detectChanges();
                },
                error: (err: any) => {
                    console.error('Clinical intelligence API failed:', err);
                    this.clinicalReport = '';
                    this.errorMessage =
                        'Failed to load clinical intelligence. Please try again.';
                    this.cdr.detectChanges();
                }
            });
    }

    retry(): void {
        this.getClinicalIntelligence();
    }

    runClinicalDiagnosis(): void {
        if (!this.clinicalReport?.trim() || this.diagnosisLoading) {
            return;
        }
        this.diagnosisLoading = true;
        this.diagnosisError = '';
        this.diagnosisReport = '';
        this.http.post(
            'https://ghoapps.com/AI/diagnosis/analyze',
            JSON.stringify(this.clinicalReport),
            {
                headers: { 'Content-Type': 'application/json' },
                responseType: 'text'
            }
        ).pipe(
            finalize(() => {
                this.diagnosisLoading = false;
                this.cdr.detectChanges();
            })
        ).subscribe({
            next: (res: string) => {
                let report = res?.trim() ?? '';

                if (report.startsWith('"') && report.endsWith('"')) {
                    try {
                        const parsed = JSON.parse(report);
                        if (typeof parsed === 'string') {
                            report = parsed;
                        }
                    } catch {
                        report = res?.trim() ?? '';
                    }
                }

                this.diagnosisReport = report;

                if (!report.trim()) {
                    this.diagnosisError =
                        'No clinical diagnosis report was returned.';
                    return;
                }

                this.dialog.open(ClinicalDiagnosisDialogComponent, {
                    data: { report: this.diagnosisReport },
                    width: '850px',
                    maxWidth: '95vw',
                    maxHeight: '90vh',
                    ariaLabel: 'Clinical diagnosis summary',
                });
            },
            error: (err: any) => {
                console.error('Clinical diagnosis API failed:', err);

                this.diagnosisError =
                    typeof err?.error === 'string' && err.error.trim()
                        ? err.error
                        : err?.error?.message ??
                          'Failed to generate the clinical diagnosis. Please try again.';
            }
        });
    }
}