import {
  Component,
  ChangeDetectorRef,
  inject,
  OnInit,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { catchError } from 'rxjs';
import { tags, ghoresult } from '../../../../../model/ghomodel';
import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';
import { HospitalHeader } from '../../../../../core/controls/hospital-header/hospital-header';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

@Component({
    selector: 'lab-order-summary',
    standalone: true,
    imports: [CommonModule, GhoIcon, HospitalHeader],
    templateUrl: './lab-order-summary.html',
    styleUrl: './lab-order-summary.css'
})
export class LabOrdersListSummary implements OnInit {
    constructor(private cdr: ChangeDetectorRef) { }
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    readonly appointmentID = input<any>();
    readonly orderid = input<string>("0");
    isPdfLoading = false;
    ord: [] = [];
    orddtl: any[] = [];

    ngOnInit() {
        this.get();
    }
    get() {
        this.tv = [];
        this.tv.push({ T: 'dk1', V: this.orderid() });
        this.tv.push({ T: 'c10', V: '6' });
        this.srv
            .getdata('dworder', this.tv)
            .pipe(
                catchError((err) => {
                    // this.srv.openDialog('Lab Order', 'e', err?.message ?? 'Please try again.');
                    throw err;
                }),
            )
            .subscribe((r) => {
                this.res = r;
                if (r.Status == 1) {
                    this.ord = r.Data[0][0];
                    this.orddtl = r.Data[1];
                    this.cdr.markForCheck();
                } else {
                    this.srv.openDialog('Lab Order', 'w', this.res.Info);
                }
            });
    }
    get testCount(): number {
        return this.orddtl?.length ?? 0;
    }

    get totalAmount(): number {
        return this.orddtl?.reduce(
            (total: number, item: any) => total + Number(item.RateAmount || 0),
            0
        ) ?? 0;
    }

    async downloadPdf(): Promise<void> {
        if (this.isPdfLoading) {
            return;
        }
        this.isPdfLoading = true;
        this.cdr.detectChanges();

        await new Promise<void>(resolve => {
            requestAnimationFrame(() => {
                resolve();
            });
        });

        try {

            const element = document.querySelector(
                '.lab-order-summary'
            ) as HTMLElement;

            if (!element) {
                console.error('Lab order summary not found');
                return;
            }

            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff'
            });

            const imageData = canvas.toDataURL('image/png');

            const pdf = new jsPDF('p', 'mm', 'a4');

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            const imageWidth = pageWidth;

            const imageHeight =
                (canvas.height * imageWidth) / canvas.width;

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

            // Additional pages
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

            pdf.save('lab-order-summary.pdf');

        } catch (error) {

            console.error(
                'PDF generation failed:',
                error
            );

        } finally {

            // Stop loading
            this.isPdfLoading = false;

            // Force Angular UI update
            this.cdr.detectChanges();
        }
    }

    printSummary(): void {
        const source = document.querySelector('.azure-blade-xl.open .blade-content')
            ?? document.querySelector('.azure-blade.open .blade-content');

        const printRoot = document.getElementById('print-root');

        if (!source || !printRoot) {
            window.print(); // fallback
            return;
        }
        printRoot.innerHTML = source.innerHTML;
        window.print();
        setTimeout(() => {
            printRoot.innerHTML = '';
        }, 500);
    }
}