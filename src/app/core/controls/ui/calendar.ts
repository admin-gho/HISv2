import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { GhoIcon } from './icon';

type View = 'days' | 'months' | 'years';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Month calendar panel (no Angular Material). Click the title to jump by month or year.
 *   <gho-cal [value]="date" (picked)="set($event)" />
 */
@Component({
  selector: 'gho-cal',
  standalone: true,
  imports: [GhoIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar.html',
  styleUrl: './calendar.scss',
})
export class GhoCalendar {
  value = input<Date | null>(null);
  min = input<Date | null>(null);
  max = input<Date | null>(null);
  showToday = input(true);
  picked = output<Date>();

  view = signal<View>('days');
  cursor = signal(new Date());
  readonly weekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  readonly months = MONTHS;

  constructor() {
    effect(() => {
      const v = this.value();
      const d = v && !isNaN(v.getTime()) ? v : new Date();
      this.cursor.set(new Date(d.getFullYear(), d.getMonth(), 1));
    });
  }

  title = computed(() => {
    const c = this.cursor();
    if (this.view() === 'years') { const s = this.yearStart(); return `${s} – ${s + 23}`; }
    if (this.view() === 'months') return String(c.getFullYear());
    return `${LONG[c.getMonth()]} ${c.getFullYear()}`;
  });

  days = computed(() => {
    const c = this.cursor(), y = c.getFullYear(), m = c.getMonth();
    const lead = new Date(y, m, 1).getDay();
    const out: { d: Date; out: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - lead + i);
      out.push({ d, out: d.getMonth() !== m });
    }
    // drop a trailing week that is entirely next month
    return out.slice(35).every((x) => x.out) ? out.slice(0, 35) : out;
  });

  /** The one day reached with Tab: the picked day, else today, else the first day of the month that can be picked. */
  tabDay = computed(() => {
    const all = this.days().filter((x) => !this.disabled(x.d));
    return (all.find((x) => this.isSel(x.d)) ?? all.find((x) => this.isToday(x.d)) ?? all.find((x) => !x.out) ?? all[0])?.d.getTime();
  });

  yearStart = computed(() => this.cursor().getFullYear() - (this.cursor().getFullYear() % 24));
  years = computed(() => Array.from({ length: 24 }, (_, i) => this.yearStart() + i));

  same(a: Date | null, b: Date | null) {
    return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  isToday(d: Date) { return this.same(d, new Date()); }
  isSel(d: Date) { return this.same(d, this.value()); }
  disabled(d: Date) {
    const lo = this.min(), hi = this.max();
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return (!!lo && t < new Date(lo.getFullYear(), lo.getMonth(), lo.getDate()).getTime())
      || (!!hi && t > new Date(hi.getFullYear(), hi.getMonth(), hi.getDate()).getTime());
  }

  step(n: number) {
    const c = this.cursor();
    if (this.view() === 'days') this.cursor.set(new Date(c.getFullYear(), c.getMonth() + n, 1));
    else if (this.view() === 'months') this.cursor.set(new Date(c.getFullYear() + n, c.getMonth(), 1));
    else this.cursor.set(new Date(c.getFullYear() + 24 * n, c.getMonth(), 1));
  }

  zoomOut() { this.view.set(this.view() === 'days' ? 'months' : 'years'); }
  pickYear(y: number) { this.cursor.set(new Date(y, this.cursor().getMonth(), 1)); this.view.set('months'); }
  pickMonth(m: number) { this.cursor.set(new Date(this.cursor().getFullYear(), m, 1)); this.view.set('days'); }
  pick(d: Date) { if (!this.disabled(d)) this.picked.emit(d); }
  today() { const t = new Date(); this.pick(new Date(t.getFullYear(), t.getMonth(), t.getDate())); }

  /** Arrow keys move the focused day. */
  key(e: KeyboardEvent, d: Date) {
    const move: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!(e.key in move)) return;
    e.preventDefault();
    const cal = (e.currentTarget as HTMLElement).closest('.cal');
    const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + move[e.key]);
    if (n.getMonth() !== this.cursor().getMonth()) this.cursor.set(new Date(n.getFullYear(), n.getMonth(), 1));
    setTimeout(() => (cal?.querySelector(`[data-day="${n.toDateString()}"]`) as HTMLElement | null)?.focus(), 0);
  }
}
