import {
  ChangeDetectorRef,
  Component,
  computed,
  EventEmitter,
  inject,
  input,
  OnChanges,
  OnInit,
  Output,
  output,
  signal,
  SimpleChanges, viewChild, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';


import { catchError, throwError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { GHODataTable } from '../../core/controls/table/table';
import { tags, ghoresult } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { GhoIcon } from '../../core/controls/ui/icon';



@Component({
  selector: 'accounts',
  standalone: true,
  imports: [FormsModule, CommonModule, GhoIcon, GHODataTable, GHODataWindow],
  templateUrl: './accounts.html',
  styleUrl: '../schedule.css'
})
export class Accounts implements OnInit, OnChanges {
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  isEdit: boolean = false;
  dsday: [] = [];
  appointments = signal<any[]>([]);
  doctors: string[] = [];
  statuses: string[] = [];
  totalCount = computed(() => this.appointments().length);
  id: string = "0";
  createAppointment = output<void>();
  loading: boolean = false;
  selectedDate = signal<Date>(new Date());
  selectedVisitType = signal<string>('All');
  filtertext = signal<string>('');

  ngOnInit() {
    this.get();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['drid'] && !changes['drid'].firstChange) {
      this.get();
    }
  }
  rowclicked(v:string)
  {
    this.id=v;
    this.isEdit=true;
  }
  setfilter(t: string, v: string) {
    this.filtertext.set(v);
  }
  formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
  }

  types = computed(() => {
    const counts = new Map<string, number>();
    this.appointments().forEach(item => {
      const type = item["Type"];
      if (type) {
        counts.set(
          type,
          (counts.get(type) ?? 0) + 1
        );
      }
    });
    return Array.from(counts, ([type, count]) => ({
      type,
      count
    }));
  });

  onSaveSuccess(e: any) {

  }


  statusCounts = computed(() => {
    const counts = new Map<string, number>();
    this.appointments().forEach(item => {
      const status = item["Status"];
      if (status) {
        counts.set(
          status,
          (counts.get(status) ?? 0) + 1
        );
      }
    });
    return Array.from(counts, ([status, count]) => ({
      status,
      count
    }));
  });

  get() {
    let v = this.formatDate(this.selectedDate())
    if (v === undefined || v === null) {
      this.appointments.set([]);
      return;
    }
    this.filtertext.set('');
    this.loading = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: v });
    this.tv.push({ T: 'c1', V: '1' });
    this.tv.push({ T: 'c10', V: '15' });
    this.srv
      .getdata('helper', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Doctor Info', 'e', err?.message ?? 'Failed to load Doctor Info.');
          return throwError(() => err);
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.appointments.set(r.Data[0]);
          this.doctors = ['All', ...new Set(this.appointments().map(x => x["Doctor"]).filter(Boolean))];
          this.statuses = ['All', ...new Set(this.appointments().map(x => x["Status"]).filter(Boolean))];
          this.loading = false;
          this.cdr.detectChanges();
        } else {
          this.loading = false;
          this.srv.openDialog('Doctor Info', 'w', this.res.Info);
        }
      });
  }



  completedCount = computed(
    () => this.appointments().filter(x => x.Status === 'Completed').length
  );

  consultationCount = computed(
    () => this.appointments().filter(x => x.Status === 'In Consultation').length
  );

  waitingCount = computed(
    () => this.appointments().filter(x => x.Status === 'Waiting').length
  );

  cancelledCount = computed(
    () => this.appointments().filter(x => x.Status === 'Cancelled').length
  );

  scheduledCount = computed(
    () => this.appointments().filter(x => x.Status === 'Scheduled').length
  );

  previousDay(): void {
    const value = new Date(this.selectedDate());
    value.setDate(value.getDate() - 1);
    this.selectedDate.set(value);
    this.get();
  }

  nextDay(): void {
    const value = new Date(this.selectedDate());
    value.setDate(value.getDate() + 1);
    this.selectedDate.set(value);
    this.get();
  }

  today(): void {
    this.selectedDate.set(new Date());
  }

  dateChanged(value: Date | null): void {
    if (value) {
      this.selectedDate.set(new Date(value));
      this.get();
    }
  }
}
