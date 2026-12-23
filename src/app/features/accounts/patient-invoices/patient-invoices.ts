import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnChanges, SimpleChanges, inject, input, model } from '@angular/core';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHODataTable } from '../../../core/controls/table/table';
import { PatientInvoiceDetail } from '../patient-invoices-detail/patient-invoices-detail';

@Component({
  selector: 'patient-invoices',
  standalone: true,
  imports: [CommonModule, GHODataTable, PatientInvoiceDetail],
  templateUrl: './patient-invoices.html',
  styleUrl: './patient-invoices.scss'
})

export class PatientInvoices implements OnChanges {
  clear() {
    throw new Error('Method not implemented.');
  }
  readonly invoices = model<any[]>([]);
  readonly pat = input<string>("");
  readonly patientId = input<string>('0');
  detail: [] = [];
  pay: [] = [];
  selectedId: number | null = null;
  invdesc:string="";
  loadingList = false;
  error = '';
  totalBilled = 0;
  totalPaid = 0;
  totalDue = 0;
  selectedInv: any;
  private selectionVersion = 0;
  isPayment: boolean = false;
  invoiceNumber: string = '0';

  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  dataSource: any;
  perpagecount: any;
  hidepagesize: any;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patientId']) {
      this.loadInvoices();
    }
    if (changes['invoices']) {
      this.preparetotals();
    }
  }

  openPayment(): void {
    this.invoiceNumber = this.selectedInv?.['Invoice #'] ?? '';
    this.isPayment = true;
  }

  closePayment(): void {
    this.isPayment = false;
  }

  loadInvoices(): void {
    this.invoices.set([]);
    const patientId = this.patientId();
    if (patientId == undefined || patientId == null || patientId == "" || patientId == "0") {
      this.cdr.detectChanges();
      return;
    }

    this.selectionVersion++;
    this.invoices.set([]);
    this.pay = null;
    this.detail = null;
    this.selectedId = null;
    this.error = '';
    this.loadingList = true;

    this.tv = [
      { T: 'dk1', V: patientId },
      { T: 'c10', V: '19' }
    ];
    this.srv.getdata('helper', this.tv).subscribe({
      next: (r: any) => {
        if (r?.Status == 1 && r.Data?.[0]?.[0]) {
          this.invoices.set(r.Data[0][0]);
          this.loadingList = false;
          this.preparetotals();
          this.cdr.detectChanges();

        } else {
          console.warn('Unable to load patient Invoice information:', r?.Info);
        }
      },

      error: (err: any) => {
        this.loadingList = false;
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to load patient Invoice information.'
        );
      }
    });
  }

  preparetotals() {
    this.totalBilled = 0;
    this.totalPaid = 0;
    this.totalDue = 0;

    if (this.invoices() != undefined && this.invoices() != null && this.invoices().length > 0) {
      const rows = this.invoices();
      this.totalBilled = rows.reduce((sum, i) => sum + i['Amount'], 0);
      this.totalPaid = rows.reduce((sum, i) => sum + i['Paid'], 0);
      this.totalDue = rows.reduce((sum, i) => sum + i['Due'], 0);
    }
  }

  openInvoice(inv: any): void {
    this.invoiceNumber = inv["invoiceId"];
    this.invdesc= inv["Service"];
   /*  this.selectedInv = invoice;
    const version = ++this.selectionVersion;
    this.selectedId = invoice.invoiceId;
    this.detail = [];
    this.pay = [];
    this.error = '';
    this.loadingDetail = true;
    this.tv = [
      { T: 'dk1', V: this.selectedId.toString() },
      { T: 'c1', V: '2' },
      { T: 'c10', V: '20' }

    ];
    this.srv.getdata('acct', this.tv).subscribe({
      next: (r: any) => {
        if (r?.Status == 1) {
          this.detail = r.Data[0];
          this.pay = r.Data[1];
          this.loadingDetail = false;
          this.cdr.detectChanges();

        } else {
          console.warn('Unable to load patient Invoice information:', r?.Info);
        }
      },

      error: (err: any) => {
        this.loadingDetail = false;
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to load patient Invoice information.'
        );
      }
    }); */
  }
}
