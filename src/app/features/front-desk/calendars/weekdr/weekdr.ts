import { GhoMessageBox } from '../../../../core/controls/reusable-dialog/message-box';
import { CommonModule, formatDate } from '@angular/common';
import { ChangeDetectorRef, Component, computed, effect, EventEmitter, inject, Output, signal, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, throwError, finalize } from 'rxjs';
import { tags } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';

type VisitType = 'Consultation' | 'Follow-up' | 'New Patient' | 'Procedure';

interface Doctor {
  id: number;
  name: string;
  specialty: string;
}

interface Appointment {
  id: number;
  doctorId: number;
  patientName: string;
  date: string;       // Local YYYY-MM-DD
  time: string;       // HH:mm, 24-hour clock
  type: VisitType;
}

@Component({
  selector: 'weekdr',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './weekdr.html',
  styleUrl: './weekdr.scss',
})
export class DoctorWeek {
  private readonly messageBox = inject(GhoMessageBox);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  srv = inject(GHOService);
  tv: tags[] = [];
  apts = signal<any[]>([]);
  @Output() aptselected = new EventEmitter<string>();
  readonly defaultdocid = input<string>("0");

  constructor() {
    effect(() => {
      const week = this.days();
      const doctorId = this.selectedDoctorId();
      if (!doctorId || !week.length) return;
      this.get();
    });
  }

  private toMdy(d: Date): string {
    return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;   // matches CONVERT(DATE, @Key2, 101)
  }

  readonly doctors: Doctor[] = [
    { id: 1, name: 'Dr. Rajesh Kumar', specialty: 'Internal Medicine' },
    { id: 2, name: 'Dr. Anita Rao', specialty: 'Cardiology' },
    { id: 3, name: 'Dr. John Smith', specialty: 'Family Medicine' },
  ];

  readonly selectedDoctorId = signal(1);
  readonly currentDate = signal(new Date());
  readonly today = new Date();
  readonly hours = { start: 8, end: 17 };

  readonly days = computed(() => {
    const start = new Date(this.currentDate());
    start.setHours(12, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  });

  readonly slots = Array.from(
    { length: (this.hours.end - this.hours.start) * 2 },
    (_, index) => {
      const totalMinutes = this.hours.start * 60 + index * 30;
      return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
    }
  );
  loadingmsg: string;
  loading: boolean;
  drs: any;
  drson: any;
  booked: any;

  get() {
    this.tv = [];
    //this.tv.push({ T: 'dk1', V: this.selectedDoctorId().toString() });
    this.tv.push({ T: 'dk2', V: formatDate(this.currentDate(), 'MM/dd/yyyy', 'en-US').toString() });
    this.tv.push({ T: 'dk1', V: this.defaultdocid() });
    this.tv.push({ T: 'c10', V: '3.1' });
    this.loadingmsg = "Loding schedule ..";
    this.srv.getdata('dwsch', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog(
          'Schedule', 'e', err?.message ?? 'Failed to load Schedule Info.');
        return throwError(() => err);
      }),
      finalize(() => {
        this.loading = false;
        this.cdr.detectChanges();
      })
    )
      .subscribe((r) => {
        if (r.Status == 1) {
          this.loadingmsg = "Loding schedule for the day";
          this.apts.set(r.Data[0]);
          this.loadingmsg = "";
          this.cdr.detectChanges();
        } else {
          this.apts.set(null);
          this.loadingmsg = "";
          this.srv.openDialog('Doctor Schedule', 'w', "");
        }
      });
  }

  readonly appointments = computed<Appointment[]>(() => {
    const week = this.days();
    return this.apts().map(({ weekday, ...visit }) => ({
      ...visit,
      date: this.dateKey(week[weekday])
    }));
  });

  readonly appointmentMap = computed(() => {
    const result = new Map<string, Appointment>();
    for (const appointment of this.appointments()) {
      result.set(`${appointment.date}|${appointment.time}`, appointment);
    }
    return result;
  });

  readonly selectedDoctor = computed(
    () => this.doctors.find(doctor => doctor.id === this.selectedDoctorId())!
  );

  readonly weekLabel = computed(() => {
    const days = this.days();
    const start = days[0];
    const end = days[6];
    const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    return `${monthDay.format(start)} – ${monthDay.format(end)}, ${end.getFullYear()}`;
  });

  setDoctor(id: number | string): void {
    this.selectedDoctorId.set(Number(id));
  }

  changeWeek(offset: number): void {
    const date = new Date(this.currentDate());
    date.setDate(date.getDate() + offset * 7);
    this.currentDate.set(date);
  }

  goToday(): void {
    this.currentDate.set(new Date());
  }

  dateKey(date: Date): string {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  getAppointment(day: Date, time: string): Appointment | undefined {
    return this.appointmentMap().get(`${this.dateKey(day)}|${time}`);
  }

  isToday(day: Date): boolean {

    return this.dateKey(day) === this.dateKey(this.today);
  }

  isLunch(time: string): boolean {
    return false;
    return time === '12:00' || time === '12:30';
  }

  formatTime(time: string): string {
    const [hours, minutes] = time.split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
  }


  openSlot(day: Date, time: string): void {
    const appointment = this.getAppointment(day, time);
    if (appointment) {
      this.messageBox.show({ title: 'Appointment', type: 'info', message: `${appointment.patientName}\n${appointment.type}\n${this.formatTime(time)}\n${this.dateKey(day)}` });
    } else if (!this.isLunch(time)) {
      this.messageBox.show({ title: 'Available slot', type: 'info', message: `${this.dateKey(day)} at ${this.formatTime(time)}` });
    }
  }
}
