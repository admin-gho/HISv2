
import {
  ChangeDetectorRef,
  Component,
  OnChanges,
  SimpleChanges,
  inject,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, throwError } from 'rxjs';
import { GHOService } from '../../../../../services/ghosrvs';
import { tags } from '../../../../../model/ghomodel';
import { HttpClient } from '@angular/common/http';
import { marked } from 'marked';
import { GhoIcon } from '../../../../../core/controls/ui/icon';
@Component({
    selector: 'gho-ai-diagnosis-report',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon],
    templateUrl: './ai-diagnosis-report.html',
    styleUrl: './ai-diagnosis-report.css'
})
export class GHOAiDiagnosisReportComponent implements OnChanges {

    readonly appointmentId = input('0');
    readonly patientId = input('0');

    prompt = '';
    editedPrompt = '';
    report = '';
    editedReport = '';
    loading = false;
    saving = false;
    isPromptEditOpen = false;
    isEditOpen = false;
    savedReports: any[] = [];

    srv = inject(GHOService);
    private http = inject(HttpClient);
    private cdr = inject(ChangeDetectorRef);

    ngOnChanges(changes: SimpleChanges) {
        if (changes['appointmentId'] || changes['patientId']) {
            const appointmentId = this.appointmentId();
            const patientId = this.patientId();
            if (
                appointmentId &&
                patientId &&
                String(appointmentId) !== '0' &&
                String(patientId) !== '0'
            ) {
                this.getAiDiagnosisPrompt();
                this.getReportList();
            }
        }
    }

    getAiDiagnosisPrompt() {
        const tv: tags[] = [
            { T: 'c10', V: '1' },
            { T: 'dk1', V: String(this.appointmentId()) },
            { T: 'dk2', V: String(this.patientId()) }
        ];
        this.srv.getdata('aiassist', tv).subscribe({
            next: (res: any) => {
                if (
                    res?.Status === 1 &&
                    res?.Data?.length > 0 &&
                    res.Data[0]?.length > 0
                ) {
                    this.prompt = res.Data[0][0]?.msg ?? '';
                    this.cdr.detectChanges();
                } else {
                    this.prompt = '';
                    console.warn('No clinical prompt returned.');
                }
            },
            error: (err: any) => {
                console.error('AI diagnosis prompt API failed:', err);
            }
        });
    }


    formatReport(content: string): string {
        if (!content) {
            return '';
        }
        const normalized = content
            .replace(/\\n/g, '\n')
            .replace(/\r\n/g, '\n')
            .replace(/\r/g, '\n')
            .replace(/\\t/g, '    ')
            .trim();

        return marked.parse(normalized, {
            async: false,
            breaks: true
        }) as string;
    }

    generateAiReport(prompt: string) {
        if (!prompt?.trim()) {
            console.warn('Cannot generate report: prompt is empty.');
            return;
        }

        this.loading = true;
        this.report = '';

        this.http.post(
             'https://ghoapps.com/AI/diagnosis/analyze',
            JSON.stringify(prompt),
            {
                headers: {
                    'Content-Type': 'application/json'
                },
                responseType: 'text'
            }
        ).pipe(
            finalize(() => {
                this.loading = false;
                this.cdr.detectChanges();
            })
        ).subscribe({
            next: (res: string) => {
                let content = res?.trim() ?? '';

                if (content.startsWith('"') && content.endsWith('"')) {
                    try {
                        const parsed = JSON.parse(content);

                        if (typeof parsed === 'string') {
                            content = parsed;
                        }
                    } catch (err) {
                        console.warn('Response is not a valid JSON-encoded string:', err);
                    }
                }

                this.report = content;
                this.cdr.detectChanges();
            },
            error: (err: any) => {
                console.error('AI report generation failed:', err);

                this.report = '';
                this.cdr.detectChanges();

                console.error(
                    'Error details:',
                    err?.error?.message ?? err?.message ?? 'Unknown API error'
                );
            },
            complete: () => {
                
            }
        });
    }


    saveAiReport() {
        if (!this.report?.trim()) {
            return;
        }
        this.saving = true;
        const tv: tags[] = [
            { T: 'c10', V: '30' },
            { T: 'dk1', V: String(this.appointmentId()) },
            { T: 'dk2', V: String(this.patientId()) },
            { T: 'c1', V: this.report }
        ];

        this.srv.getdata('prxassist', tv).subscribe({
            next: (res: any) => {
                if (res?.Status === 1) {
                    this.report = '';
                    this.editedReport = '';
                    this.getReportList();
                }
            },
            error: (err: any) => {
                console.error('Failed to save AI report:', err);
            },
            complete: () => {
                this.saving = false;
                this.cdr.detectChanges();
            }
        });
    }

    getReportList() {
        const tv: tags[] = [
            { T: 'c10', V: '32' },
            { T: 'dk1', V: String(this.appointmentId()) },
            { T: 'dk2', V: String(this.patientId()) }
        ];
        this.srv.getdata('prxassist', tv).pipe(
            catchError((err) => {
                console.error('Failed to fetch saved reports:', err);
                return throwError(() => err);
            })
        ).subscribe({
            next: (res: any) => {
                if (res?.Status === 1 && res?.Data?.length > 0) {
                    this.savedReports = res.Data[0] ?? [];
                } else {
                    this.savedReports = [];
                }

                this.cdr.detectChanges();
            }
        });
    }

    saveToSummary(report: any) {
        const tv: tags[] = [
            { T: 'c10', V: '33' },
            { T: 'dk1', V: String(report.ID) }
        ];

        this.srv.getdata('prxassist', tv).pipe(
            catchError((err) => {
                console.error('Failed to save report to summary:', err);
                return throwError(() => err);
            })
        ).subscribe({
            next: (res: any) => {
                if (res?.Status === 1) {
                    this.getReportList();
                }
            }
        });
    }

    openPromptEditor() {
        this.editedPrompt = this.prompt;
        this.isPromptEditOpen = true;
    }

    closePromptEditor() {
        this.isPromptEditOpen = false;
    }

    savePrompt() {
        this.prompt = this.editedPrompt;
        this.isPromptEditOpen = false;
    }

    openEditor() {
        this.editedReport = this.report;
        this.isEditOpen = true;
    }

    closeEditor() {
        this.isEditOpen = false;
    }

    saveReport() {
        this.report = this.editedReport;
        this.isEditOpen = false;
    }
}
