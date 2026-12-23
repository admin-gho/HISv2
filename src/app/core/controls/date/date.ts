import { ChangeDetectorRef, Component, ElementRef, EventEmitter, OnChanges, Output, SimpleChanges, signal, viewChild, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { GhoIcon } from '../ui/icon';
import { GhoCalendar } from '../ui/calendar';
import { GhoDob } from '../ui/dob';
import { GhoPop } from '../ui/pop';

/**
 * Date (and optional time) field.
 * row.v = 'yyyy-MM-dd'; when row.t == 13 the time goes to row.txt as 'h:mm AM'.
 * Birth / DOB fields open a Year · Month · Day picker instead of a calendar.
 */
@Component({
  selector: 'prx-date',
  standalone: true,
  providers: [DatePipe],
  imports: [GhoIcon, GhoCalendar, GhoDob, GhoPop],
  templateUrl: './date.html',
  styleUrl: './date.scss',
})
export class PRXDate implements OnChanges {
  constructor(private cdr: ChangeDetectorRef, private datePipe: DatePipe) {}
  readonly row = input<any>([]);
  readonly hidetime = input<boolean>(false);
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly v = input<number | null>(0);

  selectedTime: string = '09:00';
  hours: number[] = Array.from({ length: 12 }, (_, i) => i + 1);
  minutes: string[] = ['00', '15', '30', '45'];
  periods: string[] = ['AM', 'PM'];
  hh = 12;
  mm = '00';
  am = 'AM';

  selectedDate: Date | null = null;
  isOpen = signal(false);
  private field = viewChild<ElementRef<HTMLElement>>('field');


  get isBirth(): boolean {
    const n = String(this.row()?.['n'] ?? '').toLowerCase();
    return n.includes('birth') || n.includes('dob');
  }

  get showTime(): boolean {
    return String(this.row()?.['t']) == '13' && !this.hidetime();
  }

  get display(): string {
    return this.selectedDate ? (this.datePipe.transform(this.selectedDate, 'dd MMM yyyy') ?? '') : '';
  }

  get hasValue(): boolean {
    return !!this.selectedDate;
  }

  open() {
    this.isOpen.set(!this.isOpen());
  }

  close() {
    this.isOpen.set(false);
    this.field()?.nativeElement.focus();
  }

  istime() {
    const row = this.row();
    const t = this.hh.toString() + ':' + this.mm + ' ' + this.am;
    const h = Number(this.hh), m = Number(this.mm);
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59 && (this.am === 'AM' || this.am === 'PM')) {
      this.selectedTime = t;
      row['txt'] = t;
      this.itemchanged.emit(row);
    }
  }

  setTime(part: 'hh' | 'mm' | 'am', val: string) {
    if (part === 'hh') this.hh = Number(val);
    else if (part === 'mm') this.mm = val;
    else this.am = val;
    this.istime();
  }

  toampm(time24: string) {
    if (!time24) return;
    const s = String(time24).trim();
    // accepts '14:30' or '2:30 PM'
    const [hm, ap] = s.split(' ');
    const [hoursStr, minutesStr] = hm.split(':');
    let hours = parseInt(hoursStr, 10);
    if (isNaN(hours)) return;
    if (ap) {
      this.am = ap.toUpperCase() === 'PM' ? 'PM' : 'AM';
    } else {
      this.am = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
    }
    if (hours === 0) hours = 12;
    this.hh = hours;
    this.mm = (minutesStr ?? '00').padStart(2, '0').slice(0, 2);
    if (!this.minutes.includes(this.mm)) this.minutes = [...this.minutes, this.mm].sort();
  }

  clear(e?: Event) {
    const row = this.row();
    e?.stopPropagation();
    this.selectedDate = null;
    row['v'] = null;
    this.itemchanged.emit(row);
    this.cdr.detectChanges();
  }

  formatDate(): string {
    if (this.selectedDate == null) return '';
    const date = this.selectedDate;
    if (isNaN(date.getTime())) return '';
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['v']) {
      this.selectedDate = null;
    }
    if (changes['row'] && changes['row'].currentValue != changes['row'].previousValue) {
      const row = this.row();
      const d = row?.['d'];
      if (!d || d === '0' || d === '') {
        this.selectedDate = null;
      } else {
        // 'yyyy-MM-dd' is read as a local date (not UTC) so the day never shifts
        const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
        this.selectedDate = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d);
        if (isNaN(this.selectedDate.getTime()) || this.selectedDate.getFullYear() < 1900) this.selectedDate = null;
      }
      this.toampm(row?.['txt']);
      this.cdr.detectChanges();
    }
  }

  /** Accepts a Date, or an event object with .value (old Material handler shape). */
  dateChanged(event: any) {
    const row = this.row();
    this.selectedDate = event instanceof Date ? event : (event?.value ?? null);
    row['v'] = this.formatDate();
    this.itemchanged.emit(row);
    this.isOpen.set(false);
  }
}
