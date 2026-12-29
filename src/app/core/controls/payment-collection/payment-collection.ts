import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../ui/icon';

@Component({
  selector: 'gho-payment-collection',
  standalone: true,
  imports: [
    FormsModule,
    CommonModule,
    GhoIcon
  ],
  templateUrl: './payment-collection.html',
  styleUrls: ['./payment-collection.scss']
})
export class PaymentCollectionComponent {

  showDiscount = false;
  showDiscountForm = false;
  discountDescription = '';
  discountType = 'Percentage';
  discountValue: number | null = null;
  discountReason = '';

  readonly subtotal = input('0.00');
  readonly discount = input('0.00');
  readonly tax = model('0.00');
  readonly totalAmount = input('0.00');
  readonly dueAmount = input('0.00');

  @Output() paymentReceived = new EventEmitter<any>();

  paymentMethod = 'Cash';
  receivedAmount = '';
  reference = '';

  readonly methods = [
    { v: 'Cash', icon: 'payments' },
    { v: 'Card', icon: 'credit_card' },
    { v: 'UPI', icon: 'qr_code_2' },
    { v: 'Insurance', icon: 'health_and_safety' },
    { v: 'Pay Later', icon: 'schedule' },
    { v: 'Other', icon: 'more_horiz' },
  ];
  readonly discountOptions = ['Senior Citizen', 'Employee', 'Staff', 'Corporate', 'Insurance', 'Festival Offer'];

  /** Amount that will be collected: what was typed, else the amount due. */
  get toCollect(): number {
    const typed = Number(this.receivedAmount);
    return this.receivedAmount !== '' && !isNaN(typed) ? typed : this.num(this.dueAmount());
  }

  /** Change to give back when more than the due amount is received. */
  get change(): number {
    return Math.max(0, this.toCollect - this.num(this.dueAmount()));
  }

  num(v: any): number {
    const n = Number(String(v ?? '').split(',').join(''));
    return isNaN(n) ? 0 : n;
  }

  money(v: any): string {
    return '₹' + this.num(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  fillDue() {
    this.receivedAmount = String(this.num(this.dueAmount()));
  }

  collectPayment() {
    this.paymentReceived.emit({
      amount: this.receivedAmount,
      method: this.paymentMethod,
      reference: this.reference
    });
  }

  appliedDiscount: any = {
    name: 'Senior Citizen Discount',
    percent: 10,
    amount: 22.50
  };

  addDiscount() {
    this.showDiscountForm = true;
  }

  applyDiscount() {
    this.appliedDiscount = {
      name: this.discountDescription || 'Custom Discount',
      percent: this.discountType === 'Percentage'
        ? this.discountValue
        : 0,
      amount: this.discountType === 'Amount'
        ? this.discountValue
        : this.discountValue
    };

    this.showDiscountForm = false;
  }

  editDiscount() {
    this.discountDescription = this.appliedDiscount.name;
    this.discountType =
      this.appliedDiscount.percent > 0 ? 'Percentage' : 'Amount';
    this.discountValue =
      this.appliedDiscount.percent > 0
        ? this.appliedDiscount.percent
        : this.appliedDiscount.amount;

    this.showDiscountForm = true;
  }

  removeDiscount() {
    this.appliedDiscount = null;
  }

  cancelDiscount() {
    this.showDiscountForm = false;
  }

}