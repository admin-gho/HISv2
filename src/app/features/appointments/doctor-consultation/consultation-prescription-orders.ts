import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { catchError } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface PrescriptionTest {
  i: number;
  n: string;
  s: number | boolean;
  Dosage: string;
  Quantity: number;
  DurationDays: number;
}

export interface PrescriptionOrder {
  i: number;
  ii: string;
  dt: string;
  d: PrescriptionTest[];
}

@Component({
  selector: 'consultation-prescription-orders',
  standalone: true,
  imports: [CommonModule, GhoIcon, ReactiveFormsModule, FormsModule],
  template: `
  <br>
     <div class="azure-card">
      <div class="azure-header">
        <span class="subtitle">Prescriptions </span>
        <div class="header-buttons">
          <div (click)="actionclicked.emit(['new', 0])"  class="header-actions icon-wrapper-sm">
            <gho-icon class="icon-sm">add</gho-icon>
          </div>
        </div>
      </div>

      @for (order of prescription; track order.i) {
      <div class="order-card" >
            <div class="azure-header">
              <span class="subtitle"><span class="order-id">Order #{{ order.ii }}</span></span>
              <div class="header-buttons">
                <div class="action-btn pr10" (click)="actionclicked.emit(['edit', order.i])" >
                  <gho-icon class="icon-sm ">edit</gho-icon> Edit
                </div>
                <div (click)="actionclicked.emit(['print', order.i])" class="action-btn pr10">
                  <gho-icon class="icon-sm ">print</gho-icon> Print
                </div>
                <div class="action-btn " (click)="actionclicked.emit(['share', order.i])" >
                  <gho-icon class="icon-sm">share</gho-icon> Share
                </div>
              </div>
            </div>
@if(order.d?.length > 0) {
  <table class="test-table">
    <thead>
      <tr>
        <th>Medication</th>
        <th>Dosage</th>
        <th>Quantity</th>
        <th>Duration</th>
      </tr>
    </thead>

    <tbody>
      @for (test of order.d; track test.i) {
        <tr>
          <td>{{ test.n }}</td>
          <td>{{ test.Dosage || '-' }}</td>
          <td>{{ test.Quantity ?? '-' }}</td>
          <td>{{ test.DurationDays ?? '-' }} days</td>
        </tr>
      }
    </tbody>
  </table>
}

@if(order.d?.length === 0) {
  <div class="no-tests">
    No medicines recorded for this order.
  </div>
}

      </div>
            }
    </div>
  `,
  styles: [`
    .lab-orders {
      display: flex;
      flex-direction: column;
      gap: 16px;
      font-family: inherit;
    }
     .order-card {
      border-bottom: 1px solid #eee;
    }

    .order-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid #eee;
    }

    .order-header .order-info {
      display: flex;
      flex-direction: column;
    }

    .order-header .order-id {
      font-weight: 600;
      font-size: 1rem;
    }

    .order-header .order-date {
      font-size: 0.8rem;
      color: #777;
    }

    .order-header .order-total {
      font-weight: 600;
      color: #1565c0;
    }

    .test-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.88rem;
    }

    .test-table th {
          background: #f8fafc;
    color: #64748b;
    text-align: left;
    padding: 7px 8px;
    font-size: 11px;
    font-weight: 600;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
    }

    .test-table td {
      padding: 7px 8px;
    color: #475569;
    font-size: 11px;
    font-weight: 400;
    border-bottom: 1px solid #f1f5f9;
    vertical-align: middle;
    }

    .amount-col {
      text-align: right;
    }

    .status-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 600;
      background: #eee;
      color: #666;
    }

    .status-badge.status-completed {
      background: #e8f5e9;
      color: #2e7d32;
    }

    .status-badge.status-pending {
      background: #fff3e0;
      color: #ef6c00;
    }
      .header-buttons {
      display: flex;
      align-items: center;
      gap: 8px;
}
      .test-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.test-table th {
  background: #f8fafc;
  color: #64748b;
  text-align: left;
  padding: 10px;
  font-size: 11px;
  font-weight: 600;
  border-bottom: 1px solid #e5e7eb;
  white-space: nowrap;
}

.test-table td {
  padding: 10px;
  color: #475569;
  font-size: 12px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}
      
  `]
})

export class ConsultationPrescriptionOrders implements OnChanges, OnInit {
  constructor(
    private cdr: ChangeDetectorRef,
  ) { }
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  readonly aptid = input<string>('0');
  readonly handle = input<number>(0);
  readonly orderType = input<'appointment' | 'inpatient' | 'external'>('appointment');
  @Output() actionclicked = new EventEmitter<[string | null, any]>();
  loading = false;
  prescription: PrescriptionOrder[] = [];


  ngOnInit(): void {
    this.get();
  }

  private getOrderTypeCode(): string {
    switch (this.orderType()) {
      case 'appointment':
        return '1';
      case 'inpatient':
        return '2';
      case 'external':
        return '3';
      default:
        return '1';
    }
  }

  get(): void {
    this.loading = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.aptid() });
    this.tv.push({ T: 'c1', V: this.getOrderTypeCode() });
    this.tv.push({ T: 'c2', V: '4' });
    this.tv.push({ T: 'c10', V: '16' });
    this.srv
      .getdata('dworder', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Prescription', 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r: any) => {
        this.res = r;
        if (r.Status == 1) {
          const prescriptionString = r.Data?.[0]?.[0]?.o;
          this.prescription = prescriptionString ? JSON.parse(prescriptionString) : [];
          this.cdr.detectChanges();
        } else {
          this.prescription = [];
          this.srv.openDialog('Prescription', 'e', r.Info);
        }
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aptid'] || changes['handle'] || changes['orderType']) {
      const aptid = this.aptid();
      if (aptid && aptid !== '0') {
        this.get();
      } else {
        this.prescription = [];
      }
    }
  }

}