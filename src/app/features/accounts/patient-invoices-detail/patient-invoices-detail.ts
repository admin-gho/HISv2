import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnChanges, SimpleChanges, inject, input } from '@angular/core';
import { GHOService } from '../../../services/ghosrvs';
import { Payments } from '../../../core/controls/payment/payment';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'patient-invoices-dtl',
  standalone: true,
  imports: [CommonModule, GhoIcon, Payments],
  templateUrl: './patient-invoices-detail.html',
  styleUrl: './patient-invoices-detail.scss'
})
export class PatientInvoiceDetail implements OnChanges {
  readonly invid = input<string>('0');
  readonly pat = input<string>('');
  readonly invsrvs = input<string>('');

  detail: any[] = [];
  pay: any[] = [];
  inv: any[] = [];
  loadingDetail = false;
  error = '';
  isPayment: boolean = false;

  private srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['invid']) this.openInvoice();
  }

  openPayment(): void {
    this.isPayment = true;
  }

  closePayment(): void {
    this.isPayment = false;
  }
  openInvoice(): void {
    this.detail = [];
    this.pay = [];
    this.error = '';
    this.loadingDetail = true;

    const tv = [
      { T: 'dk1', V: this.invid() },
      { T: 'c1', V: '2' },
      { T: 'c10', V: '20' }
    ];

    this.srv.getdata('acct', tv).subscribe({
      next: (r: any) => {
        if (r?.Status == 1) {
          this.detail = r.Data[0];
          this.pay = r.Data[1];
          this.inv = r.Data[2][0];
          this.cdr.detectChanges();
        } else {
          this.error = r?.Info ?? 'Unable to load invoice.';
        }
        this.loadingDetail = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadingDetail = false;
        this.srv.openDialog('Patient', 'e', 'Unable to load patient Invoice information.');
      }
    });
  }
}