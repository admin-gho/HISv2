import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { HospitalHeader } from '../../../core/controls/hospital-header/hospital-header';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
    selector: 'print-lab-result',
    standalone: true,
    imports: [CommonModule, GhoIcon, HospitalHeader],
    templateUrl: './print-lab-result.html',
    styleUrl: './print-lab-result.css'
})
export class PrintLabResult implements OnInit {

    readonly patientid = input<string | number | null>(null);
    readonly orderid = input<string>('0');
    readonly labReportInfo = input<any>({});

    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    cdr = inject(ChangeDetectorRef);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    isLoading: boolean = false;
    errorMessage:string= '';
    ord: any = {
        Patient: '',
        Doctor: '',
        CreatedAt: '',
        LabOrderID: '',
        Age: '',
        Gender: '',
        PatientPhone: '',
        Specialty: '',
        OrderDate: ''
    };
    labResults: any[] = [];
    isPrintLabOrder: boolean = false;

    ngOnInit(): void {
        setTimeout(() => {
            this.getLabReport();
        }, 0);
    }

    getLabReport(): void {
        this.tv = [];
        const orderid = this.orderid();
        if (!orderid || orderid === '0') {
            this.isLoading = false;
            this.cdr.detectChanges();
            return;
        }

        this.isLoading = true;
        this.errorMessage = '';

        this.tv.push({
            T: 'dk1',
            V: orderid
        });

        this.tv.push({
            T: 'dk2',
            V: '1'
        });

        this.tv.push({
            T: 'c9',
            V: 'labreport'
        });

        this.tv.push({
            T: 'c10',
            V: '3'
        });

        this.srv.getdata('dwops', this.tv).subscribe({
            next: (r) => {
                this.res = r;
                this.isLoading = false;
                if (r.Status == 1) {
                    const data = r.Data?.[0];

                    if (!data || data.length === 0) {
                        this.labResults = [];
                        this.errorMessage = 'No lab report found';
                        this.cdr.detectChanges();
                        return;
                    }
                    const reportData = data[0];
                    try {
                        const reports = JSON.parse(reportData.rptdtl);

                        if (!reports || reports.length === 0) {
                            this.labResults = [];
                            this.errorMessage = 'No lab report found';
                            this.cdr.detectChanges();
                            return;
                        }
                        const report = reports[0];
                        this.ord = {
                            Patient: report.Patient || '',
                            Doctor: report.Doctor || '',
                            CreatedAt: report.CreatedAt || '',
                            LabOrderID: report.ID || this.orderid(),
                            Age: report.Age || '',
                            Gender: report.Gender || '',
                            PatientPhone: report.PatientPhone || '',
                            Specialty: report.Specialty || '',
                            OrderDate: report.OrderDate || report.CreatedAt || ''
                        };
                        this.labResults = [];
                        if (report.Categories?.length) {
                            report.Categories.forEach((category: any) => {
                                if (category.Results?.length) {
                                    category.Results.forEach((result: any) => {
                                        this.labResults.push({
                                            category: category.Test || '',
                                            testName: result.TestName || '',
                                            result: result.Result || '',
                                            unit: result.Unit || '',
                                            normalValues: result.NormalValues || ''
                                        });
                                    });
                                }
                            });
                        }
                        this.cdr.detectChanges();
                    } catch (error) {
                        console.error('Error parsing rptdtl:', error);
                        this.labResults = [];
                        this.errorMessage = 'Unable to read lab report data';
                        this.cdr.detectChanges();
                    }
                } else {
                    this.labResults = [];
                    this.errorMessage = r.Info || 'Unable to load lab report';
                    this.srv.openDialog(
                        'Lab Report',
                        'w',
                        this.errorMessage
                    );
                    this.cdr.detectChanges();
                }
            },
            error: (err) => {
                this.isLoading = false;
                this.labResults = [];
                console.error('Lab Report API Error:', err);
                this.errorMessage =
                    err?.Info || 'Unable to load lab report';
                this.srv.openDialog(
                    'Lab Report',
                    'e',
                    this.errorMessage
                );
                this.cdr.detectChanges();
            }
        });
    }

    get resultCount(): number {
        return this.labResults.length;
    }


    printResult(): void {
        const source = document.querySelector(
            '.azure-blade-xl.open print-lab-result .lab-order-summary, .azure-blade.open print-lab-result .lab-order-summary'
        ) as HTMLElement | null;

        const printRoot = document.getElementById('print-root');

        if (!source || !printRoot) {
            window.print();
            return;
        }
        printRoot.replaceChildren(source.cloneNode(true));
        window.print();
    }

}