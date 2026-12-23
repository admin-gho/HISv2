import { CommonModule } from '@angular/common';
import {
  Component,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef,
  inject,
  input
} from '@angular/core';
import { catchError, finalize, of } from 'rxjs';
import { GHOService } from '../../../../services/ghosrvs';
import { GhoScribeLauncherService } from '../../../ghoscribe/ghoscribe-launcher.service';
import { environment } from '../../../../../environments/environment';
import { DischargeSummaryComponent } from '../discharge-summary/discharge-summary';
import { GhoIcon } from '../../../../core/controls/ui/icon';

interface AdmissionDetails {
    ID: number;
    Patient: string;
    Age: string;
    Gender: string;
    PatientPhone: string;
    Doctor: string;
    Specialty: string;
    AdmissionDate: string;
    BedID: number | null;
    BedNo: string | null;
    AdmittedBy: string;
    IsDisCharged: string;
    DisChargeDate: string | null;
    DisChargeBy: string | null;
    Diagnosis: string;
    DisChargeComment: string | null;
    DisChargeProposedBy: string | null;
    Outcome: string | null;
    BystanderName: string;
    BystanderPhone: string | null;
}

@Component({
    selector: 'app-overview',
    standalone: true,
    imports: [CommonModule, GhoIcon, DischargeSummaryComponent],
    templateUrl: './overview.html',
    styleUrl: './overview.css'
})
export class Overview implements OnChanges {
    readonly admissionID = input<string | number>('0');
    readonly patientID = input<string | number>('0');

    private srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);
    private readonly scribe = inject(GhoScribeLauncherService);


    tv: { T: string; V: string }[] = [];
    details: AdmissionDetails | null = null;
    loading = false;
    errorMessage = '';
    projectName = environment.project;
    readonly patientDetails = input<any>(null);

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['admissionID']) {
            this.getDetails();
        }
    }

    getDetails(): void {
        const id = String(this.admissionID() ?? '').trim();
        if (!id || id === '0') {
            this.details = null;
            this.errorMessage = '';
            this.loading = false;
            return;
        }
        this.loading = true;
        this.errorMessage = '';
        this.details = null;
        this.tv = [
            { T: 'dk1', V: id },
            { T: 'c10', V: this.projectName == 'PRXHIS' ? '201' : '16' }
        ];
        this.srv.getdata('assist', this.tv)
            .pipe(
                catchError(err => {
                    this.errorMessage =
                        err?.message ?? 'Unable to load admission details.';
                    this.srv.openDialog(
                        'Admission Overview',
                        'e',
                        this.errorMessage
                    );
                    return of(null);
                }),
                finalize(() => {
                    this.loading = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (!r) return;
                if (r.Status == 1) {
                    const result = r.Data?.[0]?.[0] ?? r.Data?.[0] ?? null;
                    this.details = result;
                    this.errorMessage = result
                        ? ''
                        : 'No admission details found for this admission.';
                } else {
                    this.details = null;
                    this.errorMessage =
                        r.Info || 'No admission details found.';
                }
                this.cdr.detectChanges();
            });
    }

    get isDischarged(): boolean {
        return String(this.details?.IsDisCharged ?? '')
            .toLowerCase() === 'yes';
    }

    formatDate(value: string | null | undefined): string {
        if (!value) return '—';

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return '—';

        return new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(date);
    }

    formatDateTime(value: string | null | undefined): string {
        if (!value) return '—';

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return '—';

        return new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    display(value: string | number | null | undefined): string {
        if (value === null || value === undefined || value === '') {
            return '—';
        }

        return String(value).trim() || '—';
    }

    openBrowserPopup(): void {
        const admissionID = this.admissionID();
        if (!admissionID || admissionID === '0') {
            this.srv.openDialog('Scribe', 'e', 'Please select a patient first.');
            return;
        }

        this.scribe.openPopup(String(admissionID));
    }
}
