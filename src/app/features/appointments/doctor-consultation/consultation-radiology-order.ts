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

export interface RadiologyTest {
    testName: string;
    labStatus: string | boolean;
    rateAmount: number;
    DetailID?: number;
}

export interface RadiologyOrder {
    id: number;
    orderID: string;
    orderDate: string;
    ProviderNotes?: string;
    tests: RadiologyTest[];
}

@Component({
    selector: 'consultation-radiology-orders',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule, GhoIcon],
    template: `
    <section class="panel">
      <header class="head">
        <div class="title">
          <gho-icon class="title-icon">medical_services</gho-icon>
          <h3>Radiology orders</h3>
          @if (radiology.length) {
          <span class="count" [attr.aria-label]="radiology.length + ' orders'">{{ radiology.length }}</span>
          }
        </div>
        <button type="button" class="btn primary" (click)="actionclicked.emit(['new', 0])">
          <gho-icon>add</gho-icon>New order
        </button>
      </header>

      @for (order of radiology; track order.orderID) {
      <article class="order">
        <div class="order-head">
          <dl class="meta">
            <div>
              <dt>Order no.</dt>
              <dd class="order-no">{{ order.orderID }}</dd>
            </div>
            @if (order.orderDate) {
            <div>
              <dt>Ordered on</dt>
              <dd>{{ order.orderDate }}</dd>
            </div>
            }
            <div>
              <dt>Tests</dt>
              <dd>{{ order.tests?.length || 0 }}</dd>
            </div>
          </dl>
          <div class="order-actions">
            <button type="button" class="action" [attr.aria-label]="'Edit order ' + order.orderID"
              (click)="actionclicked.emit(['edit', order.id])">
              <gho-icon>edit</gho-icon>Edit
            </button>
            <button type="button" class="action" [attr.aria-label]="'Print order ' + order.orderID"
              (click)="actionclicked.emit(['print', order.id])">
              <gho-icon>print</gho-icon>Print
            </button>
            <button type="button" class="action" [attr.aria-label]="'Share order ' + order.orderID"
              (click)="actionclicked.emit(['share', order.id])">
              <gho-icon>share</gho-icon>Share
            </button>
          </div>
        </div>

        @if (order.tests?.length) {
        <table class="tests">
          <thead>
            <tr>
              <th scope="col" class="no-col">#</th>
              <th scope="col">Radiology test</th>
              <th scope="col" class="status-col">Status</th>
              <th scope="col" class="amount-col">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            @for (test of order.tests; track test.DetailID) {
            <tr>
              <td class="no-col">{{ $index + 1 }}</td>
              <td class="name">{{ test.testName }}</td>
              <td class="status-col">
                <span class="status" [ngClass]="{
                  'completed': test.labStatus === true || test.labStatus === 'Completed',
                  'pending': test.labStatus === false || test.labStatus === 'Pending'
                }">{{ test.labStatus === true ? 'Completed' : (test.labStatus === false ? 'Pending' : (test.labStatus || '-')) }}</span>
              </td>
              <td class="amount-col">{{ test.rateAmount | number: '1.2-2' }}</td>
            </tr>
            }
          </tbody>
        </table>
        } @else {
        <p class="no-tests">No radiology tests recorded for this order.</p>
        }
      </article>
      } @empty {
      <p class="empty">{{ loading ? 'Loading radiology orders…' : 'No radiology orders for this visit yet.' }}</p>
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

    .tests {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    .tests th,
    .tests td {
      height: 36px;
      padding: 6px 12px;
      text-align: left;
      vertical-align: middle;
      border-bottom: 1px solid #e9eef4;
    }

    .tests th {
      height: 32px;
      color: #44536a;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      border-bottom-color: var(--line);
    }

    .tests tbody tr:last-child td {
      border-bottom: 0;
    }

    .tests tbody tr:hover {
      background: #f6f9fd;
    }

    .tests .no-col {
      width: 44px;
      padding-right: 0;
      color: var(--soft);
      font-variant-numeric: tabular-nums;
    }

    .tests .name {
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    .tests .status-col {
      width: 170px;
    }

    .tests .amount-col {
      width: 130px;
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .status {
      position: relative;
      display: inline-block;
      padding-left: 16px;
      color: #44536a;
      font-size: 12px;
      font-weight: 600;
    }

    .status::before {
      content: '';
      position: absolute;
      top: .3em;
      left: 0;
      width: 9px;
      height: 9px;
      box-sizing: border-box;
      border: 2px solid currentColor;
      border-radius: 50%;
    }

    .status.completed {
      color: #1e6b34;
    }

    .status.completed::before {
      background: currentColor;
    }

    .status.pending {
      color: #9a5200;
    }

    .empty,
    .no-tests {
      margin: 0;
      color: var(--soft);
    }

    .empty {
      padding: 32px 16px;
      text-align: center;
    }

    .no-tests {
      padding: 12px;
    }

    @container (max-width: 460px) {
      .order-actions {
        width: 100%;
      }

      .tests .no-col {
        display: none;
      }

      .tests th,
      .tests td {
        padding: 6px 8px 6px 12px;
      }

      .tests .status-col {
        width: 106px;
      }

      .tests .amount-col {
        width: 92px;
        padding: 6px 12px 6px 0;
      }
    }
  `]
})

export class ConsultationRadiologyOrders implements OnChanges, OnInit {

    constructor(private cdr: ChangeDetectorRef) { }
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    readonly aptid = input<string>('0');
    readonly handle = input<number>(0);
    readonly ordertype = input<string>('1');

    @Output() actionclicked =
        new EventEmitter<[string | null, any]>();
    loading:boolean = false;
    radiology: RadiologyOrder[] = [];

    ngOnInit(): void {
        this.loadRadiologyOrders();
    }

    loadRadiologyOrders(): void {
        this.loading = true;
        this.tv = [];
        this.tv.push({ T: 'dk1', V: this.aptid() });
        this.tv.push({ T: 'c1', V: this.ordertype() });
        this.tv.push({ T: 'c10', V: '29' });
        this.srv
            .getdata('dworder', this.tv)
            .pipe(
                catchError((err) => {
                    this.loading = false;
                    this.srv.openDialog(
                        'Radiology',
                        'e',
                        err?.message || 'Unable to load radiology orders'
                    );
                    throw err;
                })
            )
            .subscribe((r: any) => {
                this.res = r;
                this.loading = false;
                if (r.Status == 1) {
                    const radiologyString = r.Data?.[0]?.[0]?.radiology;
                    this.radiology = radiologyString
                        ? JSON.parse(radiologyString)
                        : [];
                    this.cdr.detectChanges();
                } else {
                    this.radiology = [];
                    this.srv.openDialog('Radiology', 'e', r.Info);
                }
            });
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (
            (changes['handle'] && !changes['handle'].firstChange) ||
            (changes['aptid'] && !changes['aptid'].firstChange) ||
            (changes['ordertype'] && !changes['ordertype'].firstChange)
        ) {
            this.loadRadiologyOrders();
        }
    }
}