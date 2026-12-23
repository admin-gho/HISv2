import {
    ChangeDetectorRef,
    Component,
    inject,
    input,
    OnChanges,
    SimpleChanges
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOUtitity } from '../../../services/utilities';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { ShareComponent } from '../../../core/controls/share/share';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
    selector: 'gho-lab-appointment-details',
    standalone: true,
    imports: [CommonModule, GhoIcon, ShareComponent],
    templateUrl: './lab-appointment-details.html',
    styleUrls: ['./lab-appointment-details.css']
})
export class GHOLabAppointmentDetails implements OnChanges {

    utl = inject(GHOUtitity);
    cdr = inject(ChangeDetectorRef);

    tag = input<string>('visits');
    key = input<string>('0');

    data: any[] = [];
    isPdfLoading = false;
    isShareLabOrder = false;

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['key'] && this.key() !== '0') {
            this.loadLabData();
        }
    }

    loadLabData(): void {
        this.utl.view(this.key(), this.tag(), '1').subscribe({
            next: (r) => {
                const raw = r?.[0]?.[0];
                try {
                    this.data = raw?.['rptdtl'] ? JSON.parse(raw['rptdtl']) : [];
                    if (!Array.isArray(this.data)) {
                        this.data = [];
                    }
                } catch (error) {
                    console.error('Error parsing lab report:', error);
                    this.data = [];
                }
                this.cdr.detectChanges();
            },
            error: (err) => {
                console.error('Error loading lab report:', err);
                this.data = [];
                this.cdr.detectChanges();
            }
        });
    }

    openShare(): void {
        this.isShareLabOrder = true;
        this.cdr.detectChanges();
    }

    async downloadPdf(): Promise<void> {
        if (this.isPdfLoading) {
            return;
        }

        this.isPdfLoading = true;
        this.cdr.detectChanges();
        await new Promise<void>(resolve => setTimeout(resolve, 0));

        try {
            const element = document.querySelector('.lab-report-card') as HTMLElement | null;
            if (!element) {
                console.error('Lab report not found');
                return;
            }

            const canvas = await html2canvas(element, {
                scale: 1.5,
                useCORS: true,
                backgroundColor: '#ffffff'
            });

            const imageData = canvas.toDataURL('image/jpeg', 0.92);
            const pdf = new jsPDF('p', 'mm', 'a4');

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const imageWidth = pageWidth;
            const imageHeight = (canvas.height * imageWidth) / canvas.width;

            let heightLeft = imageHeight;
            let position = 0;

            pdf.addImage(imageData, 'JPEG', 0, position, imageWidth, imageHeight);
            heightLeft -= pageHeight;

            while (heightLeft > 0) {
                position = heightLeft - imageHeight;
                pdf.addPage();
                pdf.addImage(imageData, 'JPEG', 0, position, imageWidth, imageHeight);
                heightLeft -= pageHeight;
            }

            const reportId = this.data?.[0]?.ID ?? this.key();
            pdf.save(`lab-report-${reportId}.pdf`);
        } catch (error) {
            console.error('Lab report PDF generation failed:', error);
        } finally {
            this.isPdfLoading = false;
            this.cdr.detectChanges();
        }
    }

    printSummary(): void {
        const report = document.querySelector('.lab-report-card') as HTMLElement | null;
        const printRoot = document.getElementById('print-root');

        if (!report || !printRoot) {
            console.error('Lab report or print root not found');
            return;
        }

        printRoot.replaceChildren();
        const clone = report.cloneNode(true) as HTMLElement;

        const header = clone.querySelector('.report-header') as HTMLElement | null;
        if (header) {
            header.style.gridTemplateColumns = 'repeat(2, 1fr)';
        }

        const table = clone.querySelector('.report-table') as HTMLTableElement | null;
        if (table) {
            table.style.width = '100%';
            table.style.minWidth = '0';
        }

        printRoot.appendChild(clone);
        window.print();
    }
}