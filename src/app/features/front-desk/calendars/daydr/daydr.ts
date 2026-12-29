import { CommonModule, formatDate } from '@angular/common';
import { Component, computed, EventEmitter, inject, OnChanges, OnDestroy, OnInit, Output, output, signal, SimpleChanges, input } from '@angular/core';
import { Subscription } from 'rxjs';
import { tags } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../../core/controls/ui/date-pop';

export interface DoctorVisit {
  id: number;
  patientId: number;
  patientName: string;
  date: string;            // yyyy-MM-dd
  start: string;           // HH:mm
  durationMinutes: number;
  type: string;
  status: string;
  reason?: string;
}

export interface DaySlot { date: string; time: string; }

@Component({
  selector: 'daydr',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoDatePop],
  templateUrl: './daydr.html',
  styleUrl: './daydr.scss'
})
export class DoctorDay implements OnInit, OnChanges, OnDestroy {
  readonly calOpen = signal(false);
  readonly doctorName = input('Doctor');
  readonly defaultdocid = input('0');  
  @Output() aptselected = new EventEmitter<string>();
  appointmentClick = output<DoctorVisit>();
  slotClick = output<DaySlot>();
  dateChange = output<Date>();
  addAppointment = output<Date>();

  private srv = inject(GHOService);
  private request?: Subscription;

  // Change these three settings to adjust the calendar.
  readonly startHour = 8;
  readonly endHour = 17;
  readonly slotMinutes = 30;
  readonly slotHeight = 58;

  selectedDate = signal(new Date());
  appointments = signal<DoctorVisit[]>([]);
  loading = signal(false);

  readonly selectedKey = computed(() => this.dateKey(this.selectedDate()));
  readonly dayVisits = computed(() => this.appointments()
    .filter(v => v.date === this.selectedKey() && v.status !== 'Cancelled')
    .sort((a, b) => a.start.localeCompare(b.start)));
  readonly visitCount = computed(() => this.dayVisits().length);
  readonly checkedInCount = computed(() => this.dayVisits()
    .filter(v => v.status === 'Checked In' || v.status === 'In Progress').length);
  readonly completedCount = computed(() => this.dayVisits()
    .filter(v => v.status === 'Completed').length);
  readonly dayLabel = computed(() => formatDate(this.selectedDate(), 'EEEE, MMMM d, yyyy', 'en-US'));
  readonly shortLabel = computed(() => formatDate(this.selectedDate(), 'MMM d, yyyy', 'en-US'));

  readonly totalMinutes = (this.endHour - this.startHour) * 60;
  readonly timelineHeight = this.totalMinutes / this.slotMinutes * this.slotHeight;
  readonly times = Array.from({ length: this.totalMinutes / this.slotMinutes + 1 }, (_, i) =>
    this.timeText(this.startHour * 60 + i * this.slotMinutes));

  ngOnInit(): void { this.loadAppointments(); }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['defaultdocid'] && !changes['defaultdocid'].firstChange) {
      this.loadAppointments();
    }
  }

  ngOnDestroy(): void { this.request?.unsubscribe(); }

  previousDay(): void { this.changeDay(-1); }
  nextDay(): void { this.changeDay(1); }
  goToday(): void { this.setDate(new Date()); }
  pickDate(date: Date | null): void { if (date) this.setDate(date); }

  private changeDay(days: number): void {
    const date = new Date(this.selectedDate());
    date.setDate(date.getDate() + days);
    this.setDate(date);
  }

  private setDate(date: Date): void {
    this.selectedDate.set(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    this.dateChange.emit(this.selectedDate());
    this.loadAppointments();
  }

  // Your existing GHOService endpoint: dwsch, date in dk1, doctor ID in dk2.
  loadAppointments(): void {
    this.request?.unsubscribe(); // Ignore an older response when the day changes.
    this.appointments.set([]);
    this.loading.set(true);

    const params: tags[] = [
      { T: 'dk1', V: formatDate(this.selectedDate(), 'MM/dd/yyyy', 'en-US') },
      { T: 'dk2', V: this.defaultdocid() },
      { T: 'c10', V: '1.1' }
    ];

    this.request = this.srv.getdata('dwsch', params).subscribe({
      next: (r: any) => {
        if (Number(r.Status) !== 1) {
          this.srv.openDialog('Doctor Schedule', 'w', 'Unable to load appointments.');
          return;
        }
        // Supports both Data: [[visits]] and Data: [visits].
        const data = r.Data;
        const rows = Array.isArray(data?.[0]) ? data[0] : data;
        this.appointments.set(Array.isArray(rows) ? rows as DoctorVisit[] : []);
      },
      error: (err: any) => {
        this.srv.openDialog('Doctor Schedule', 'e', err?.message ?? 'Schedule loading failed.');
        this.loading.set(false);
      },
      complete: () => this.loading.set(false)
    });
  }

  onSlotClick(index: number): void {
    if (index >= this.times.length - 1) return;
    const time = this.times[index];
    const begin = this.minutes(time);
    const end = begin + this.slotMinutes;
    const occupied = this.dayVisits().some(v =>
      begin < this.minutes(v.start) + v.durationMinutes && end > this.minutes(v.start));
    if (!occupied) this.slotClick.emit({ date: this.selectedKey(), time });
  }

  visitStyle(v: DoctorVisit): Record<string, string> {
    const begin = Math.max(0, this.minutes(v.start) - this.startHour * 60);
    const end = Math.min(this.totalMinutes, this.minutes(v.start) - this.startHour * 60 + v.durationMinutes);
    return {
      top: `${begin / this.slotMinutes * this.slotHeight + 2}px`,
      height: `${Math.max(0, (end - begin) / this.slotMinutes * this.slotHeight - 4)}px`
    };
  }

  get nowTop(): number | null {
    if (this.selectedKey() !== this.dateKey(new Date())) return null;
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes() - this.startHour * 60;
    return minutes >= 0 && minutes <= this.totalMinutes
      ? minutes / this.slotMinutes * this.slotHeight : null;
  }

  formatTime(time: string): string {
    const [h, m] = time.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  private minutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  }
  private timeText(total: number): string {
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
  private dateKey(date: Date): string { return formatDate(date, 'yyyy-MM-dd', 'en-US'); }
}
