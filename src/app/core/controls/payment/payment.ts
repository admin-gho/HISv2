import { GhoIcon } from '../ui/icon';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHODataWindow } from '../datawindow/datawindow';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';

export type PaymentMethod = 'card' | 'cash' | 'insurance' | 'other';

/** acct c10 3 → Data[1] rows. */
export interface PaymentItem { ProductName: string; Qty: number | string; Rate: number | string; }
/** invoicediscounts rows. */
export interface InvoiceDiscount { ID: number; 'Discount ID'?: string; Mode?: string; Amount?: number | string; }

/** Sent by the Collect button. */
export interface CollectRequest { invoiceId: string; method: PaymentMethod; amount: number; }

/**
 * Charges, discounts and payment for an appointment or an invoice.
 *   <payment [apptid]="appt.ID" />            (typ 'cons')
 *   <payment [invoiceid]="inv.ID" />          (typ 'inv')
 *   [payhandle]: change it to reload.  (collect): Collect button.
 */
@Component({
  selector: 'payment',
  standalone: true,
  imports: [GhoIcon, GHODataWindow],
  templateUrl: './payment.html',
  styleUrl: './payment.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Payments {
  private srv = inject(GHOService);
  private utl = inject(GHOUtitity);
  private discountobj = viewChild.required<GHODataWindow>('discountobj');

  // ---------- inputs / outputs ----------
  invoiceid = input<string>('0');
  apptid = input<string>('0');
  payhandle = input<number>(0);
  /** Currency for amounts (Intl code). */
  currency = input<string>('INR');
  collect = output<CollectRequest>();

  readonly tag = 'invoicediscounts';

  // ---------- state ----------
  loading = signal(false);
  error = signal('');
  summary = signal<Record<string, any> | null>(null);
  items = signal<PaymentItem[]>([]);
  discounts = signal<InvoiceDiscount[]>([]);
  discountsLoading = signal(false);
  invId = signal('0');                          // invoice ID (from the summary row)
  method = signal<PaymentMethod>('card');
  blade = signal(false);
  confirmDel = signal<number | null>(null);     // discount waiting for "Remove?"

  readonly methods: { key: PaymentMethod; label: string; icon: string; hint: string }[] = [
    { key: 'card', label: 'Card', icon: 'credit_card', hint: 'Card payments are secure and PCI compliant.' },
    { key: 'cash', label: 'Cash', icon: 'payments', hint: 'Count the cash and give the patient a receipt.' },
    { key: 'insurance', label: 'Insurance', icon: 'health_and_safety', hint: 'The amount is billed to the patient\'s insurance.' },
    { key: 'other', label: 'Other', icon: 'more_horiz', hint: 'UPI, bank transfer or any other method.' },
  ];

  hasSource = computed(() => this.isId(this.invoiceid()) || this.isId(this.apptid()));
  subtotal = computed(() => this.num(this.summary()?.['Amount']));
  discountTotal = computed(() => this.num(this.summary()?.['Discount']));
  due = computed(() => this.num(this.summary()?.['DueAmt']));
  paid = computed(() => Math.max(0, Math.round((this.subtotal() - this.discountTotal() - this.due()) * 100) / 100));
  paidInFull = computed(() => !!this.summary() && this.subtotal() > 0 && this.due() <= 0);
  methodHint = computed(() => this.methods.find(m => m.key === this.method())?.hint ?? '');
  canCollect = computed(() => !this.loading() && this.due() > 0);

  constructor() {
    // reload when the appointment / invoice changes, or the parent bumps payhandle
    effect(() => {
      this.invoiceid(); this.apptid(); this.payhandle();
      untracked(() => this.getPaymentList());
    });
  }

  // ---------- data ----------
  /** Summary + charge lines (acct, c10 3), then the invoice's discounts. */
  async getPaymentList() {
    const inv = this.invoiceid(), appt = this.apptid();
    const key = this.isId(inv) ? inv : appt;
    const typ = this.isId(inv) ? 'inv' : 'cons';
    this.error.set('');
    this.confirmDel.set(null);
    if (!this.isId(key)) { this.summary.set(null); this.items.set([]); this.discounts.set([]); this.invId.set('0'); return; }

    const tv: tags[] = [];
    tv.push({ T: 'dk1', V: key });
    tv.push({ T: 'dk2', V: typ });
    tv.push({ T: 'c10', V: '3' });
    this.loading.set(true);
    try {
      const r = await firstValueFrom(this.srv.getdata('acct', tv));
      if (key !== (this.isId(this.invoiceid()) ? this.invoiceid() : this.apptid())) return;   // input changed meanwhile
      if (r?.Status == 1) {
        const s = r.Data?.[0]?.[0] ?? null;
        this.summary.set(s);
        this.items.set(r.Data?.[1] ?? []);
        this.invId.set(String(s?.['ID'] ?? '0'));
        await this.loadDiscounts();
      } else {
        this.summary.set(null); this.items.set([]); this.discounts.set([]); this.invId.set('0');
        this.error.set(r?.Info || 'No payment details found.');
      }
    } catch (e: any) {
      this.error.set(e?.message ?? 'Unable to load payment details.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Discounts of the invoice (invoicediscounts). */
  async loadDiscounts() {
    const id = this.invId();
    if (!this.isId(id)) { this.discounts.set([]); return; }
    this.discountsLoading.set(true);
    try {
      const obs = await this.utl.list(id, this.tag, '');
      const res: any = await firstValueFrom(obs);
      if (id === this.invId()) this.discounts.set(res?.[0] ?? []);
    } catch {
      this.discounts.set([]);
    } finally {
      this.discountsLoading.set(false);
    }
  }

  // ---------- discounts ----------
  addDiscount() {
    if (!this.isId(this.invId())) return;
    this.discountobj().retrievedata(this.tag, 'Invoice Discount', '0', this.invId());
    this.blade.set(true);
  }

  editDiscount(d: InvoiceDiscount) {
    this.discountobj().retrievedata(this.tag, 'Invoice Discount', String(d.ID), this.invId());
    this.blade.set(true);
  }

  /** First click asks, second click removes. */
  async removeDiscount(d: InvoiceDiscount) {
    if (!d?.ID) return;
    if (this.confirmDel() !== d.ID) { this.confirmDel.set(d.ID); return; }
    this.confirmDel.set(null);
    try {
      await firstValueFrom(this.utl.del(String(d.ID), this.tag));
    } catch { /* reload shows the real state */ }
    await this.getPaymentList();
  }

  /** gho-dw saved → totals and discounts change. */
  async onDiscountSaved() {
    this.blade.set(false);
    await this.getPaymentList();
  }

  // ---------- collect ----------
  onCollectAndCheckIn() {
    if (!this.canCollect()) return;
    this.collect.emit({ invoiceId: this.invId(), method: this.method(), amount: this.due() });
  }

  // ---------- helpers ----------
  lineTotal(i: PaymentItem): number { return this.num(i.Rate) * this.num(i.Qty); }

  money(v: unknown): string {
    const n = this.num(v);
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: this.currency() || 'INR' }).format(n); }
    catch { return n.toFixed(2); }
  }

  num(v: unknown): number {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  private isId(v: unknown): boolean { return v != null && String(v).trim() !== '' && String(v) !== '0' && String(v) !== 'undefined'; }
}
