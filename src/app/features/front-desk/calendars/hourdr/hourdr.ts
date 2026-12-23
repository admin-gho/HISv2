import { CommonModule, formatDate } from '@angular/common';
import { Component, EventEmitter, OnChanges, OnInit, Output, SimpleChanges, inject, signal, computed, output, input } from '@angular/core';
import { Subscription } from 'rxjs';
import { tags } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { DoctorVisit } from '../daydr/daydr';
import { ApptBooking } from '../../../appointments/appointmentbooking/booking';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDatePop } from '../../../../core/controls/ui/date-pop';

export interface DoctorAppointment {
  id: number;
  patientId: number;
  patientName: string;
  date: string;            // YYYY-MM-DD
  start: string;           // HH:mm, 24-hour
  durationMinutes: number;
  type: string;
  status: string;
  reason?: string;
}

@Component({
  selector: 'hourdr',
  standalone: true,
  imports: [CommonModule, GhoIcon, ApptBooking, GhoDatePop],
  templateUrl: './hourdr.html',
  styleUrl: './hourdr.scss'
})
export class HourDr implements OnInit, OnChanges {
  readonly calOpen = signal(false);
closeAppointment() {
throw new Error('Method not implemented.');
}
  readonly doctorId = input(5);
  /** Replace with your API URL. Empty URL uses sample data only. */
  readonly apiUrl = input('');
  @Output() dateChange = new EventEmitter<Date>();
  readonly doctorName = input('Doctor');
  @Output() aptselected = new EventEmitter<string>();
  appointmentClick = output<DoctorAppointment>();
  srv = inject(GHOService);
  private request?: Subscription;

  datadate :string="";
  start:number = 7;
  noofhrs:number = 13

  selectedDate = signal(new Date());
  appointments = signal<DoctorAppointment[]>([]);
  loading = signal(false);
  error = signal('');

  hours = Array.from({ length: this.noofhrs }, (_, i) => i + this.start); 
  dateText = computed(() => formatDate(this.selectedDate(), 'MMM d, yyyy', 'en-US'));
  fullDateText = computed(() => formatDate(this.selectedDate(), 'EEEE, MMMM d, yyyy', 'en-US'));
  dateKey = computed(() => this.localDate(this.selectedDate()));
  total = computed(() => this.appointments().length);
  completed = computed(() => this.appointments().filter(a => a.status.toLowerCase() === 'completed').length);
  checkedIn = computed(() => this.appointments().filter(a => ['checked in', 'in progress'].includes(a.status.toLowerCase())).length);
  isbooking: boolean=false;
  edittitle: any;


  ngOnInit(): void { this.loadAppointments(); }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['doctorId']?.firstChange && changes['doctorId']) {
      this.loadAppointments();
    }
  }

  previousDay(): void { this.changeDay(-1); }
  nextDay(): void { this.changeDay(1); }
  today(): void { this.selectDate(new Date()); }
  selectDate(date: Date | null): void {
    if (!date || Number.isNaN(date.getTime())) return;
    this.selectedDate.set(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    this.dateChange.emit(this.selectedDate());
    this.loadAppointments();
  }

  closenew()
  {
     this.isbooking=false;
     this.loadAppointments();
  }
    loadAppointments(): void {
      if (this.datadate == formatDate(this.selectedDate(), 'MM/dd/yyyy', 'en-US').toString())
      {
        return ;
      }
      this.request?.unsubscribe(); // Ignore an older response when the day changes.
      this.appointments.set([]);
      this.loading.set(true);
  
      const params: tags[] = [
        { T: 'dk1', V: formatDate(this.selectedDate(), 'MM/dd/yyyy', 'en-US') },
        { T: 'dk2', V: this.doctorId().toString() },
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
          this.datadate = formatDate(this.selectedDate(), 'MM/dd/yyyy', 'en-US').toString()
        },
        error: (err: any) => {
          this.srv.openDialog('Doctor Schedule', 'e', err?.message ?? 'Schedule loading failed.');
          this.loading.set(false);
        },
        complete: () => this.loading.set(false)
      });
    }

  private changeDay(days: number): void {
    const date = new Date(this.selectedDate());
    date.setDate(date.getDate() + days);
    this.selectDate(date);
  }
  appointmentsForHour(hour: number): DoctorAppointment[] {
    return this.appointments()
      .filter(a => Number(a.start.split(':')[0]) === hour)
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  hourLabel(hour: number): string {
    return `${hour % 12 || 12}:00 ${hour >= 12 ? 'PM' : 'AM'}`;
  }

  timeLabel(time: string): string {
    const [h, m] = time.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  statusClass(status: string): string {
    switch (status.toLowerCase().trim()) {
      case 'scheduled': return 'scheduled';
      case 'confirmed': return 'confirmed';
      case 'checked in': return 'checked-in';
      case 'in Consultation': return 'in-progress';
      case 'completed': return 'completed';
      case 'No Show': return 'cancelled';
      default: return 'other';
    }
  }

  private localDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
 
}
