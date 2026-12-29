import {
  ChangeDetectorRef,
  Component,
  inject,
  OnChanges,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, finalize, of } from 'rxjs';
import { GHOService } from '../../../../../services/ghosrvs';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { HospitalHeader } from '../../../../../core/controls/hospital-header/hospital-header';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

interface AdmissionDetails {
    ID: number;
    PatientID: string;
    Patient: string;
    Age: string;
    Gender: string;
    PatientPhone: string | null;
    Doctor: string;
    Specialty: string;
    AdmissionDate: string;
    BedID: number | null;
    BedNo: string | null;
    AdmittedBy: string | null;
    IsDisCharged: string;
    DisChargeDate: string | null;
    DisChargeBy: string | null;
    Diagnosis: string | null;
    DisChargeComment: string | null;
    DisChargeProposedBy: string | null;
    Outcome: string | null;
    BystanderName: string | null;
    BystanderPhone: string | null;
    docSign: string | null;
}

interface DischargeSummary {
    ID: number;
    PatientAdmissionID: number;
    DischargeType: number;
    Summary: string | null;
    DischargeDiagnosis: string | null;
    Procedures: string | null;
    TreatmentGiven: string | null;
    HospitalCourse: string | null;
    DischargeMedications: string | null;
    FollowUpInstructions: string | null;
    DischargeCondition: string | null;
    DischargeDate: string | null;
    CreatedBy?: string | null;
    CreatedAt?: string | null;
}

interface LabTest {
    testName: string;
    labStatus: string | boolean;
    rateAmount: number;
    DetailID?: number;
}

interface LabOrder {
    id: number;
    orderID: string;
    orderDate: string;
    ProviderNotes?: string;
    tests: LabTest[];
}

interface PrescriptionTest {
    i: number;
    n: string;
    s: number | boolean;
    Dosage: string;
    Quantity: number;
    DurationDays: number;
}

interface PrescriptionOrder {
    i: number;
    ii: string;
    dt: string;
    d: PrescriptionTest[];
}

@Component({
    selector: 'app-inpatient-discharge-summary',
    standalone: true,
    imports: [CommonModule, GhoIcon, HospitalHeader],
    templateUrl: './inpatient-discharge-summary.html',
    styleUrl: './inpatient-discharge-summary.css'
})
export class InpatientDischargeSummary implements OnChanges {
    readonly admissionID = input<string>('0');
    private srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);
    tv: { T: string; V: string }[] = [];
    details: AdmissionDetails | null = null;
    labs: LabOrder[] = [];
    labLoading: boolean = false;
    prescriptions: PrescriptionOrder[] = [];
    prescriptionLoading: boolean = false;
    loading: boolean = false;
    isPdfLoading: boolean = false;
    errorMessage: string = '';
    doctorSignature: string = '';
    dischargeSummary: DischargeSummary | null = null;

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['admissionID']) {
            this.getDetails();
            this.getDischargeSummary();
            this.getLabOrders();
            this.getPrescriptionOrders()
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
            { T: 'c10', V: '16' }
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
        return this.details?.IsDisCharged?.trim().toLowerCase() === 'yes';
    }
    display(value: string | number | null | undefined): string {
        if (value === null || value === undefined || String(value).trim() === '') {
            return '—';
        }

        return String(value).trim();
    }

    formatDate(value: string | null | undefined): string {
        if (!value) return 'Not discharged';
        const date = new Date(value);
        if (isNaN(date.getTime())) return '—';
        return new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(date);
    }

    hasValue(value: string | number | null | undefined): boolean {
        return value !== null &&
            value !== undefined &&
            String(value).trim() !== '';
    }

    getDischargeSummary(): void {
        const id = String(this.admissionID() ?? '').trim();
        if (!id || id === '0') return;
        const tv = [
            { T: 'dk1', V: id },
            { T: 'c10', V: '23' }
        ];
        this.srv.getdata('assist', tv)
            .pipe(
                catchError(err => {
                    this.srv.openDialog(
                        'Discharge Summary',
                        'e',
                        err?.message ?? 'Unable to load discharge summary.'
                    );
                    return of(null);
                })
            )
            .subscribe((r: any) => {
                if (r?.Status == 1) {
                    const result = r.Data?.[0]?.[0] ?? r.Data?.[0] ?? null;
                    this.dischargeSummary = result;
                } else {
                    this.dischargeSummary = null;
                }

                this.cdr.detectChanges();
            });
    }

    getDischargeType(value: number | null | undefined): string {
        return this.dischargeTypeOptions.find(x => x.id === Number(value))?.label ?? '—';
    }

    dischargeTypeOptions = [
        { id: 1, label: 'Normal Discharge' },
        { id: 2, label: 'Transfer' },
        { id: 3, label: 'Referred to Another Hospital' },
        { id: 4, label: 'LAMA / DAMA' },
        { id: 5, label: 'Absconded' },
        { id: 6, label: 'Expired' },
        { id: 7, label: 'Other' }
    ];

    getLabOrders(): void {
        const id = String(this.admissionID() ?? '').trim();
        if (!id || id === '0') {
            this.labs = [];
            return;
        }
        this.labLoading = true;
        const tv = [
            { T: 'dk1', V: id },
            { T: 'c1', V: '2' },
            { T: 'c10', V: '5' }
        ];
        this.srv.getdata('dworder', tv)
            .pipe(
                catchError(err => {
                    this.labLoading = false;
                    this.srv.openDialog(
                        'Lab Orders',
                        'e',
                        err?.message ?? 'Unable to load lab orders.'
                    );
                    return of(null);
                }),
                finalize(() => {
                    this.labLoading = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (r?.Status == 1) {
                    const labsString = r.Data?.[0]?.[0]?.labs;
                    this.labs = labsString ? JSON.parse(labsString) : [];
                } else {
                    this.labs = [];
                }

                this.cdr.detectChanges();
            });
    }
    getLabOrderTotal(order: LabOrder): number {
        return order.tests?.reduce(
            (total, test) => total + Number(test.rateAmount || 0),
            0
        ) ?? 0;
    }

    getLabTestCount(order: LabOrder): number {
        return order.tests?.length ?? 0;
    }

    getLabStatus(status: string | boolean): string {
        if (status === true || status === 'Completed') {
            return 'Completed';
        }
        if (status === false || status === 'Pending') {
            return 'Pending';
        }
        return String(status || 'Pending');
    }

    getPrescriptionOrders(): void {
        const id = String(this.admissionID() ?? '').trim();
        if (!id || id === '0') {
            this.prescriptions = [];
            return;
        }
        this.prescriptionLoading = true;
        const tv = [
            { T: 'dk1', V: id },
            { T: 'c1', V: '2' },
            { T: 'c2', V: '4' },
            { T: 'c10', V: '16' }
        ];
        this.srv.getdata('dworder', tv)
            .pipe(
                catchError(err => {
                    this.srv.openDialog(
                        'Prescriptions',
                        'e',
                        err?.message ?? 'Unable to load prescriptions.'
                    );
                    return of(null);
                }),
                finalize(() => {
                    this.prescriptionLoading = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (r?.Status == 1) {
                    const prescriptionString = r.Data?.[0]?.[0]?.o;

                    this.prescriptions = prescriptionString
                        ? JSON.parse(prescriptionString)
                        : [];
                } else {
                    this.prescriptions = [];
                }
                this.cdr.detectChanges();
            });
    }


    async downloadPdf(): Promise<void> {
        if (this.isPdfLoading) return;
        this.isPdfLoading = true;
        this.cdr.detectChanges();
        try {
            await new Promise<void>(resolve =>
                requestAnimationFrame(() => resolve())
            );
            const element = document.querySelector(
                '.consultation-summary'
            ) as HTMLElement | null;
            if (!element) {
                console.error('Discharge summary not found');
                return;
            }
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false
            });
            const imageData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const imageWidth = pageWidth;
            const imageHeight = (canvas.height * imageWidth) / canvas.width;
            let heightLeft = imageHeight;
            let position = 0;
            pdf.addImage(
                imageData,
                'PNG',
                0,
                position,
                imageWidth,
                imageHeight
            );
            heightLeft -= pageHeight;
            while (heightLeft > 0) {
                position = heightLeft - imageHeight;
                pdf.addPage();
                pdf.addImage(
                    imageData,
                    'PNG',
                    0,
                    position,
                    imageWidth,
                    imageHeight
                );
                heightLeft -= pageHeight;
            }
            pdf.save(`discharge-summary-${this.admissionID()}.pdf`);
        } catch (error) {
            console.error('PDF generation failed:', error);
        } finally {
            this.isPdfLoading = false;
            this.cdr.detectChanges();
        }
    }

    printSummary(): void {
        const summary = document.querySelector(
            '.consultation-summary'
        ) as HTMLElement | null;
        const printRoot = document.getElementById('print-root');
        if (!summary || !printRoot) {
            console.error('Discharge summary or print root not found');
            return;
        }
        printRoot.replaceChildren();
        const clone = summary.cloneNode(true) as HTMLElement;
        printRoot.appendChild(clone);
        requestAnimationFrame(() => {
            window.print();
        });
    }
}
