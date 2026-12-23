import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { GhoDatePop } from './date-pop';
import { GhoIcon } from './icon';

/** Date form field for ngModel / formControlName. The value is a Date (local midnight) or null. */
@Component({
  selector: 'gho-date-input',
  imports: [DatePipe, GhoDatePop, GhoIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => GhoDateInput), multi: true }],
  template: `
    <button #btn type="button" class="gho-control gho-date-input" aria-haspopup="dialog" [attr.aria-expanded]="open()" [disabled]="off()"
      [attr.aria-label]="label() + (value() ? ': ' + (value() | date: 'd MMM y') : '')" (click)="open.set(!open())" (blur)="touched()">
      <span [class.ph]="!value()">{{ value() ? (value() | date: 'd MMM y') : placeholder() }}</span>
      <gho-icon>calendar_month</gho-icon>
    </button>
    <gho-date-pop [anchor]="btn" [(open)]="open" [value]="value()" [min]="min()" [max]="max()" [label]="label()" (picked)="set($event)" />
  `,
  styles: [`
    :host { display: block; width: 100%; }
    .gho-date-input { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; text-align: left; cursor: pointer; }
    .ph { opacity: .75; }
  `],
})
export class GhoDateInput implements ControlValueAccessor {
  readonly label = input('Date');
  readonly placeholder = input('Select a date');
  readonly min = input<Date | null>(null);
  readonly max = input<Date | null>(null);
  readonly value = signal<Date | null>(null);
  readonly open = signal(false);
  readonly off = signal(false);
  private changed: (d: Date | null) => void = () => {};
  touched: () => void = () => {};

  set(d: Date) { this.value.set(d); this.changed(d); }
  writeValue(v: unknown) {
    const d = v instanceof Date ? v : v ? new Date(v as string) : null;
    this.value.set(d && !isNaN(d.getTime()) ? d : null);
  }
  registerOnChange(fn: (d: Date | null) => void) { this.changed = fn; }
  registerOnTouched(fn: () => void) { this.touched = fn; }
  setDisabledState(off: boolean) { this.off.set(off); }
}
