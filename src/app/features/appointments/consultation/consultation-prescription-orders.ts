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
    <section class="panel">
      <header class="head">
        <div class="title">
          <gho-icon class="title-icon">medication</gho-icon>
          <h3>Prescriptions</h3>
          @if (prescription.length) {
          <span class="count" [attr.aria-label]="prescription.length + ' prescriptions'">{{ prescription.length }}</span>
          }
        </div>
        <button type="button" class="btn primary" (click)="actionclicked.emit(['new', 0])">
          <gho-icon>add</gho-icon>New prescription
        </button>
      </header>

      @for (order of prescription; track order.i) {
      <article class="order">
        <div class="order-head">
          <dl class="meta">
            <div>
              <dt>Order no.</dt>
              <dd class="order-no">{{ order.ii }}</dd>
            </div>
            @if (order.dt) {
            <div>
              <dt>Ordered on</dt>
              <dd>{{ order.dt }}</dd>
            </div>
            }
            <div>
              <dt>Medicines</dt>
              <dd>{{ order.d?.length || 0 }}</dd>
            </div>
          </dl>
          <div class="order-actions">
            <button type="button" class="action" [attr.aria-label]="'Edit order ' + order.ii"
              (click)="actionclicked.emit(['edit', order.i])">
              <gho-icon>edit</gho-icon>Edit
            </button>
            <button type="button" class="action" [attr.aria-label]="'Print order ' + order.ii"
              (click)="actionclicked.emit(['print', order.i])">
              <gho-icon>print</gho-icon>Print
            </button>
            <button type="button" class="action" [attr.aria-label]="'Share order ' + order.ii"
              (click)="actionclicked.emit(['share', order.i])">
              <gho-icon>share</gho-icon>Share
            </button>
          </div>
        </div>

        @if (order.d?.length) {
        <table class="medicines">
          <thead>
            <tr>
              <th scope="col" class="no-col">#</th>
              <th scope="col">Medication</th>
              <th scope="col" class="dosage-col">Dosage</th>
              <th scope="col" class="qty-col">Quantity</th>
              <th scope="col" class="days-col">Duration</th>
            </tr>
          </thead>
          <tbody>
            @for (test of order.d; track test.i) {
            <tr>
              <td class="no-col">{{ $index + 1 }}</td>
              <td class="name">{{ test.n }}</td>
              <td class="dosage-col">{{ test.Dosage || '-' }}</td>
              <td class="qty-col">{{ test.Quantity ?? '-' }}</td>
              <td class="days-col">{{ test.DurationDays == null ? '-' : test.DurationDays + (test.DurationDays == 1 ? ' day' : ' days') }}</td>
            </tr>
            }
          </tbody>
        </table>
        } @else {
        <p class="no-items">No medicines recorded for this order.</p>
        }
      </article>
      } @empty {
      @if ($any(res)?.Status == 1) {
      <p class="empty">No prescriptions for this visit yet.</p>
      }
      }
    </section>
  `,
  styles: [`
    :host {
      --accent: #0b69b3;
      --tint: #eaf4fc;
      --line: #d8e0ea;
      --ink: #14233b;
      --soft: #5f6f86;
      display: block;
      container-type: inline-size;
      color: var(--ink);
      font-size: 13px;
    }

    * {
      box-sizing: border-box;
    }

    button {
      margin: 0;
      font: inherit;
      cursor: pointer;
    }

    button:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    gho-icon {
      width: 18px;
      height: 18px;
      font-size: 18px;
      line-height: 18px;
      flex-shrink: 0;
    }

    .panel {
      margin-top: 16px;
      min-width: 0;
      overflow: hidden;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 6px;
    }

    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 52px;
      padding: 8px 12px;
      background: #fff;
      border-bottom: 1px solid var(--line);
    }

    .title {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .title-icon {
      width: 20px;
      height: 20px;
      font-size: 20px;
      line-height: 20px;
      color: var(--accent);
    }

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.4;
    }

    .count {
      min-width: 22px;
      padding: 1px 6px;
      border-radius: 4px;
      background: var(--tint);
      color: var(--accent);
      font-size: 12px;
      font-weight: 600;
      text-align: center;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 14px 0 10px;
      border: 1px solid var(--accent);
      border-radius: 4px;
      font-weight: 600;
      white-space: nowrap;
    }

    .btn.primary {
      background: var(--accent);
      color: #fff;
    }

    .btn.primary:hover {
      background: #08528c;
    }

    .order + .order {
      border-top: 1px solid #c3cedc;
    }

    .order-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 16px;
      padding: 8px 12px;
      background: #edf2f8;
      border-bottom: 1px solid var(--line);
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 28px;
      min-width: 0;
      margin: 0;
    }

    .meta dt {
      color: var(--soft);
      font-size: 11px;
      font-weight: 400;
      line-height: 1.4;
    }

    .meta dd {
      margin: 0;
      font-weight: 500;
      line-height: 1.45;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .meta .order-no {
      font-weight: 700;
    }

    .order-actions {
      display: flex;
      background: #fff;
      border: 1px solid #c3cedc;
      border-radius: 4px;
    }

    .action {
      display: inline-flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 30px;
      padding: 0 12px;
      border: 0;
      border-radius: 3px;
      background: none;
      color: #2b3f5c;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }

    .action + .action {
      border-left: 1px solid #c3cedc;
      border-top-left-radius: 0;
      border-bottom-left-radius: 0;
    }

    .action:not(:last-child) {
      border-top-right-radius: 0;
      border-bottom-right-radius: 0;
    }

    .action:hover {
      background: var(--tint);
      color: var(--accent);
    }

    .action gho-icon {
      width: 16px;
      height: 16px;
      font-size: 16px;
      line-height: 16px;
      color: var(--accent);
    }

    .medicines {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    .medicines th,
    .medicines td {
      height: 36px;
      padding: 6px 12px;
      text-align: left;
      vertical-align: middle;
      border-bottom: 1px solid #e9eef4;
    }

    .medicines th {
      height: 32px;
      color: #44536a;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      border-bottom-color: var(--line);
    }

    .medicines tbody tr:last-child td {
      border-bottom: 0;
    }

    .medicines tbody tr:hover {
      background: #f6f9fd;
    }

    .medicines .no-col {
      width: 44px;
      padding-right: 0;
      color: var(--soft);
      font-variant-numeric: tabular-nums;
    }

    .medicines .name {
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    .medicines .dosage-col {
      width: 26%;
      overflow-wrap: anywhere;
    }

    .medicines .qty-col,
    .medicines .days-col {
      width: 100px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .empty,
    .no-items {
      margin: 0;
      color: var(--soft);
    }

    .empty {
      padding: 32px 16px;
      text-align: center;
    }

    .no-items {
      padding: 12px;
    }

    @container (max-width: 460px) {
      .order-actions {
        width: 100%;
      }

      .medicines .no-col {
        display: none;
      }

      .medicines th,
      .medicines td {
        padding: 6px 8px 6px 12px;
      }

      .medicines .dosage-col {
        width: 84px;
      }

      .medicines .qty-col {
        width: 68px;
      }

      .medicines .days-col {
        width: 76px;
        padding-right: 12px;
      }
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