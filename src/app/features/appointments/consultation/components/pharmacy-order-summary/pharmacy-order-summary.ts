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
import { tags, ghoresult } from '../../../../../model/ghomodel';
import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';
import { catchError } from 'rxjs';
import { HospitalHeader } from '../../../../../core/controls/hospital-header/hospital-header';
import { GhoIcon } from '../../../../../core/controls/ui/icon';
@Component({
    selector: 'pharmacy-order-summary',
    standalone: true,
    imports: [CommonModule, GhoIcon, HospitalHeader],
    templateUrl: './pharmacy-order-summary.html',
    styleUrl: './pharmacy-order-summary.css'
})
export class PharmacyOrderSummary implements OnInit {

    constructor(
        private cdr: ChangeDetectorRef
    ) { }

    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    readonly appointmentID = input<any>();
    readonly orderid = input<string>('0');
    isPdfLoading = false;
    ord: any = {};
    orddtl: any[] = [];
    orderDetails: any = null;

    ngOnInit(): void {
        this.loadData();
    }

    loadData(): void {
        this.tv = [];
        this.tv.push({ T: 'dk1', V: this.orderid() });
        this.tv.push({ T: 'c10', V: '25' });
        this.srv
            .getdata('dworder', this.tv)
            .pipe(
                catchError((err) => {
                    this.srv.openDialog(
                        'Pharmacy Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );
                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;
                if (r.Status == 1) {
                    this.ord = r.Data[0][0];
                    this.orddtl = r.Data[1] ?? [];
                    this.cdr.markForCheck();
                } else {
                    this.srv.openDialog(
                        'Pharmacy Order',
                        'w',
                        this.res.Info
                    );
                }
            });
    }

    get medicineCount(): number {
        return this.orddtl?.length ?? 0;
    }


    getItemRate(item: any): number {
        const price = item?.UnitPrice ?? item?.RateAmount ?? item?.Rate ?? 0;
        const rate = Number(String(price).replace(/[^\d.-]/g, ''));
        return Number.isFinite(rate) ? rate : 0;
    }

    getItemAmount(item: any): number {
        if (item?.Amount != null && item.Amount !== '') {
            const amount = Number(String(item.Amount).replace(/[^\d.-]/g, ''));
            if (Number.isFinite(amount)) {
                return amount;
            }
        }
        return this.getItemRate(item) * Number(item?.Quantity ?? 0);
    }

    formatCurrency(value: number): string {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value);
    }

    get totalAmount(): number {
        return this.orddtl.reduce(
            (total: number, item: any) => total + this.getItemAmount(item),
            0
        );
    }


    async downloadPdf(): Promise<void> {
        if (this.isPdfLoading) {
            return;
        }

        this.isPdfLoading = true;
        this.cdr.detectChanges();
        await new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
                resolve();
            });
        });

        try {
            const element = document.querySelector(
                '.pharmacy-order-summary'
            ) as HTMLElement;
            if (!element) {
                console.error(
                    'Pharmacy order summary not found'
                );
                return;
            }
            const canvas = await html2canvas(
                element,
                {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff'
                }
            );

            const imageData = canvas.toDataURL('image/png');
            const pdf = new jsPDF(
                'p',
                'mm',
                'a4'
            );
            const pageWidth =
                pdf.internal.pageSize.getWidth();
            const pageHeight =
                pdf.internal.pageSize.getHeight();
            const imageWidth = pageWidth;
            const imageHeight =
                (canvas.height * imageWidth) /
                canvas.width;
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
                position =
                    heightLeft - imageHeight;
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

            const orderNumber =
                this.orderid() ||
                'pharmacy-order';

            pdf.save(
                `pharmacy-order-${orderNumber}.pdf`
            );
        } catch (error) {
            console.error(
                'Pharmacy PDF generation failed:',
                error
            );
        } finally {
            this.isPdfLoading = false;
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
