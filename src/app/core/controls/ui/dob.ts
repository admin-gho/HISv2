import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';

/**
 * Date of birth picker: Year · Month · Day in one row of lists, no calendar.
 *   <gho-dob [value]="date" (picked)="set($event)" />
 */
@Component({
  selector: 'gho-dob',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dob">
      <div class="dob-col">
        <span class="dob-h">Year</span>
        <div class="dob-list yrs">
          @for (y of years; track y) {
            <button type="button" [class.on]="y === year()" (click)="year.set(y)">{{ y }}</button>
          }
        </div>
      </div>
      <div class="dob-col">
        <span class="dob-h">Month</span>
        <div class="dob-list">
          @for (m of months; track m; let k = $index) {
            <button type="button" [class.on]="k === month()" (click)="month.set(k)">{{ m }}</button>
          }
        </div>
      </div>
      <div class="dob-col">
        <span class="dob-h">Day</span>
        <div class="dob-list days">
          @for (d of days(); track d) {
            <button type="button" [class.on]="d === day()" (click)="pickDay(d)">{{ d }}</button>
          }
        </div>
      </div>
    </div>
    <div class="dob-foot">
      <span class="dob-age">{{ preview() }}</span>
      <button type="button" class="dob-ok" [disabled]="!ready()" (click)="done()">Set date</button>
    </div>`,
  styleUrl: './dob.scss',
})
export class GhoDob {
  value = input<Date | null>(null);
  picked = output<Date>();

  readonly months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  readonly years = Array.from({ length: 121 }, (_, i) => new Date().getFullYear() - i);
  year = signal<number | null>(null);
  month = signal<number | null>(null);
  day = signal<number | null>(null);

  constructor() {
    effect(() => {
      const v = this.value();
      if (v && !isNaN(v.getTime())) { this.year.set(v.getFullYear()); this.month.set(v.getMonth()); this.day.set(v.getDate()); }
      setTimeout(() => document.querySelectorAll('.dob-list .on').forEach((e) => e.scrollIntoView({ block: 'center' })), 0);
    });
  }

  days = computed(() => {
    const n = new Date(this.year() ?? 2000, (this.month() ?? 0) + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => i + 1);
  });
  ready = computed(() => this.year() != null && this.month() != null && this.day() != null && this.day()! <= this.days().length);
  preview = computed(() => {
    if (!this.ready()) return 'Pick year, month and day';
    const b = new Date(this.year()!, this.month()!, this.day()!), t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    if (t < new Date(t.getFullYear(), b.getMonth(), b.getDate())) age--;
    return `${this.day()} ${this.months[this.month()!]} ${this.year()} · ${Math.max(0, age)} yrs`;
  });

  pickDay(d: number) { this.day.set(d); if (this.ready()) this.done(); }
  done() { if (this.ready()) this.picked.emit(new Date(this.year()!, this.month()!, this.day()!)); }
}
