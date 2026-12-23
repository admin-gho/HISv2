import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { GhoCalendar } from './calendar';
import { GhoPop } from './pop';

/**
 * Calendar that drops down from a button and closes once a day is picked. Emits only when the day changed.
 *   <button #btn type="button" (click)="open.set(!open())">{{ day() | date }}</button>
 *   <gho-date-pop [anchor]="btn" [(open)]="open" [value]="day()" (picked)="setDay($event)" />
 */
@Component({
  selector: 'gho-date-pop',
  imports: [GhoCalendar, GhoPop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <gho-pop modal [anchor]="anchor()" [(open)]="open" [align]="align()">
      @if (open()) {
        <div class="gho-pop-panel" role="dialog" aria-modal="true" [attr.aria-label]="label()">
          <gho-cal [value]="value()" [min]="min()" [max]="max()" (picked)="pick($event)" />
        </div>
      }
    </gho-pop>
  `,
})
export class GhoDatePop {
  readonly anchor = input.required<HTMLElement>();
  readonly open = model(false);
  readonly value = input<Date | null>(null);
  readonly min = input<Date | null>(null);
  readonly max = input<Date | null>(null);
  readonly align = input<'start' | 'end'>('start');
  readonly label = input('Pick a date');
  readonly picked = output<Date>();

  pick(d: Date) {
    this.open.set(false);
    if (d.toDateString() !== this.value()?.toDateString()) this.picked.emit(d);
  }
}
