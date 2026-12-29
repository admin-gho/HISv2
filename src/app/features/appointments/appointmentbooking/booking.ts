import { CommonModule } from '@angular/common';
import {
  Component,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef,
  inject,
  OnInit,
  viewChild,
  input, model
} from '@angular/core';

import { GHOUtitity } from '../../../services/utilities';
import { Timeslots } from '../../schedule/timeslot/timeslots';
import { catchError } from 'rxjs';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { FormsModule } from '@angular/forms';
import { Payments } from '../../../core/controls/payment/payment';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { finalize } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../core/controls/ui/spinner';

@Component({
  selector: 'appointment-booking',
  standalone: true,
  imports: [CommonModule, GhoIcon, Timeslots, FormsModule, GhoSpinner, Payments, GHODataWindow],
  templateUrl: './booking.html',
  styleUrls: ['./booking.css'],
})
export class ApptBooking implements OnChanges, OnInit {
  private utl = inject(GHOUtitity);
  private cdr = inject(ChangeDetectorRef);
  readonly patientid = model<string>('0');
  readonly paxds = model<any>({});
  readonly apptid = model<string>('0');
  readonly drid = model<string>('0');

  @Output() edit = new EventEmitter<void>();
  @Output() add = new EventEmitter<void>();
  @Output() closeAppointment = new EventEmitter<void>();
  istimeslots: boolean = false;
  srv = inject(GHOService);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  patient: any = {};
  slotinfo: any = null;
  apptdate!: Date;
  reason: string = '';
  notes: string = '';
  followup: boolean = false;
  dspat: any = {};
  dsdr: any = {};
  ispatients: boolean = false;
  isSaving = false;
  patientoj = viewChild<GHODataWindow>('patientoj');
  patientPreviewUrl: string | null = null;
  readonly documentTypeId = input<string>('1');
  private loadedApptId = '';

  mode: 'choose' | 'new' | 'existing' = 'choose';
  searchText = '';
  searchResults: any[] = [];
  isSearching = false;
  searchDone = false;

  get hasPatient(): boolean {
    return !!this.patientid() && this.patientid() !== '0';
  }

  get hasDoctor(): boolean {
    return !!this.drid() && this.drid() !== '0';
  }

  private pick(obj: any, pattern: RegExp): string {
    if (!obj) return '';
    for (const k of Object.keys(obj)) {
      if (pattern.test(k) && obj[k] !== null && obj[k] !== '' && obj[k] !== undefined) {
        return String(obj[k]);
      }
    }
    return '';
  }

  get doctorName(): string {
    const d = this.dsdr ?? {};
    return (
      d['Doctor'] ??
      d['Name'] ??
      d['name'] ??
      (this.pick(this.paxds(), /^doctor/i) ||
        this.slotinfo?.['n'] ||
        '')
    );
  }

  get doctorSpecialty(): string {
    const d = this.dsdr ?? {};
    return d['Specialty'] ?? d['Speciality'] ?? d['spec'] ?? this.pick(this.paxds(), /special/i);
  }

  get doctorPhone(): string {
    const d = this.dsdr ?? {};
    return d['dph'] ?? d['Phone'] ?? this.pick(this.paxds(), /^(dph|doctorphone|drphone)/i);
  }

  get doctorImage(): string {
    return this.dsdr?.['dimg'] || this.pick(this.paxds(), /^dimg/i) || 'doctor-icon.png';
  }

  chooseNew() {
    this.mode = 'new';
    this.openAddPatient();
  }

  chooseExisting() {
    this.mode = 'existing';
    this.ispatients = false;
    this.istimeslots = false;
  }

  backToChoose() {
    this.mode = 'choose';
    this.ispatients = false;
    this.searchText = '';
    this.searchResults = [];
    this.searchDone = false;
  }

  searchPatients() {
    const term = this.searchText.trim();
    if (term.length < 2 || this.isSearching) {
      return;
    }
    this.isSearching = true;
    this.searchDone = false;

    const tv: tags[] = [
      { T: 'dk1', V: term },
      { T: 'c10', V: '100' },
    ];

    this.srv
      .getdata('dwops', tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Patient', 'e', err?.message ?? 'Search failed. Please try again.');
          throw err;
        }),
        finalize(() => {
          this.isSearching = false;
          this.searchDone = true;
          this.cdr.detectChanges();
        }),
      )
      .subscribe((r) => {
        if (r.Status == 1) {
          this.searchResults = r.Data?.[0] ?? [];
        } else {
          this.searchResults = [];
          this.srv.openDialog('Patient', 'w', r.Info);
        }
      });
  }

  selectPatient(p: any) {
    this.patientid.set(p['ID'].toString());
    this.mode = 'choose';
    this.searchResults = [];
    this.searchText = '';
    this.patdr(this.patientid(), 'P');
    this.istimeslots = true;
    this.cdr.detectChanges();
  }

  openAddPatient() {
    this.ispatients = true;
    this.istimeslots = false;
    setTimeout(() => {
      this.patientoj()?.retrievedata('patient', 'Patient', 'xx', '0');
    });
  }

  ngOnInit() {
    if (this.apptid() === '0') {
      if (this.hasPatient) {
        this.patdr(this.patientid(), 'P');
        this.istimeslots = !this.hasDoctor;
      }
      if (this.hasDoctor) {
        this.patdr(this.drid(), 'D');
      }
    } else {
      this.getaptinfo();
    }
  }

  onPatientImageUploaded(success: boolean) {
    if (success) {
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['patientid']) {
      if (this.hasPatient) {
        this.ispatients = false;
        this.mode = 'choose';
        this.patdr(this.patientid(), 'P');
      } else if (this.apptid() === '0') {
        this.backToChoose();
      }
    }

    if (changes['drid'] && this.apptid() === '0' && this.hasDoctor) {
      this.patdr(this.drid(), 'D');
    }

    if (changes['apptid'] && this.apptid() !== '0') {
      this.getaptinfo();
    }
  }

  onPatientSaveSuccess(data: any) {
    const newPatientId = data?.[0];
    if (!newPatientId) {
      console.error('Patient ID not found:', data);
      return;
    }
    this.patientid.set(newPatientId.toString());
    this.ispatients = false;
    this.mode = 'choose';
    this.patdr(this.patientid(), 'P');
    this.istimeslots = true;
    this.cdr.detectChanges();
  }

  /** Loads patient (ty = 'P') or doctor (ty = 'D') information. */
  patdr(id: string, ty: string) {
    id = (id ?? '').toString();

    if (!id || id === '0') {
      console.warn('Invalid Patient/Doctor ID:', id, ty);
      return;
    }

    const tv: tags[] = [
      { T: 'dk1', V: id },
      { T: 'dk2', V: '4' },
      { T: 'c1', V: ty },
      { T: 'c10', V: '10' },
    ];

    this.srv.getdata('dwops', tv).subscribe({
      next: (r) => {
        const tables: any[] = Array.isArray(r.Data) ? r.Data : [];
        const row = tables.find((t) => Array.isArray(t) && t.length > 0)?.[0] ?? null;

        if (row) {
          if (ty === 'P') {
            this.dspat = row;
          } else if (id === (this.drid() ?? '').toString()) {
            this.dsdr = row;
          }
        } else {
          console.warn(`${ty === 'P' ? 'Patient' : 'Doctor'} not found`, id, 'Info:', r.Info);
          if (ty === 'D') {
            this.loadDoctorFromSchedule(id);
          }
        }

        this.cdr.detectChanges();
      },
      error: (err) => console.error('Patient/Doctor retrieval failed:', err),
    });
  }

  private loadDoctorFromSchedule(id: string) {
    const date = this.apptdate ?? new Date();
    const tv: tags[] = [
      { T: 'dk1', V: date.toLocaleDateString('en-US') },
      { T: 'c10', V: '1' },
    ];

    this.srv.getdata('dwsch', tv).subscribe({
      next: (r) => {
        try {
          const list = JSON.parse(r.Data?.[0]?.[0]?.['o'] ?? '[]');
          const doc = Array.isArray(list)
            ? list.find((x: any) => String(x['e']) === id)
            : null;

          const stillSelected = id === (this.drid() ?? '').toString();
          const empty = Object.keys(this.dsdr ?? {}).length === 0;

          if (doc && stillSelected && empty) {
            this.dsdr = { Doctor: doc['dr'] };
            this.cdr.detectChanges();
          }
        } catch {
        }
      },
      error: () => { },
    });
  }

  onPatientPreviewChanged(url: string | null) {
    this.patientPreviewUrl = url;
    this.cdr.detectChanges();
  }

  getaptinfo(force: boolean = false) {
    if (!this.apptid() || this.apptid() === '0') {
      return;
    }

    if (!force && this.loadedApptId === this.apptid()) {
      return;
    }
    this.loadedApptId = this.apptid();
    const tv: tags[] = [
      { T: 'dk1', V: this.apptid() },
      { T: 'dk2', V: '3' },
      { T: 'c10', V: '10' },
    ];

    this.srv
      .getdata('dwops', tv)
      .pipe(
        catchError((err) => {
          this.loadedApptId = '';
          this.srv.openDialog('Consultation', 'e', err?.message ?? 'Schedule error. Please try again.');
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;

        if (r.Status !== 1) {
          this.loadedApptId = '';
          this.srv.openDialog('Schedule', 'w', r.Info);
          return;
        }

        const appointment = r.Data?.[0]?.[0];

        if (!appointment) {
          console.warn('Appointment data not found:', r);
          this.paxds.set({});
          this.dspat = {};
          this.dsdr = {};
          this.patientid.set('0');
          this.drid.set('0');
          this.cdr.detectChanges();
          return;
        }

        this.paxds.set(appointment);
        this.slotinfo = null; 
        console.table(appointment);

        this.patientid.set(appointment['i']?.toString() ?? '0');
        this.drid.set(appointment['dr']?.toString() ?? '0');

        const dt = appointment['dt']?.toString();
        if (dt) {
          this.apptdate = this.utl.parseCompactDateTime(dt);
        }

        this.dspat = {};
        this.dsdr = {};

        if (this.patientid() !== '0') {
          this.patdr(this.patientid(), 'P');
        }
        if (this.drid() !== '0') {
          this.patdr(this.drid(), 'D');
        }

        this.cdr.detectChanges();
      });
  }

  save() {
    if (this.isSaving) {
      return;
    }

    if (!this.slotinfo) {
      this.istimeslots = true;
      this.cdr.detectChanges();
      return;
    }

    this.isSaving = true;

    const tv: tags[] = [
      { T: 'dk1', V: this.apptid() },
      { T: 'c1', V: this.slotinfo['d'] },
      { T: 'c2', V: this.patientid() },
      { T: 'c3', V: this.slotinfo['i'] },
      { T: 'c4', V: this.reason },
      { T: 'c5', V: this.notes },
      { T: 'c6', V: this.followup ? 'F' : 'N' },
      { T: 'c10', V: '10' },
    ];

    this.srv
      .getdata('dwops', tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Consultation', 'e', err?.message ?? 'Save failed. Please try again.');
          throw err;
        }),
        finalize(() => {
          this.isSaving = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (r) => {
          this.res = r;

          if (r.Status == 1) {
            this.apptid.set(r.Data[0][0]['i']);
            this.loadedApptId = this.apptid();
            this.slotinfo = null; 
            this.cdr.detectChanges();
            this.utl.snaksucess(r.Info);
          } else {
            this.srv.openDialog('Appointment', 'w', r.Info);
          }
        },
        error: () => {
          this.srv.openDialog('Appointment', 'w', this.res.Info);
        },
      });
  }

  shwodrs() {
    this.istimeslots = true;
  }

  // ---------- redesign helpers ----------
  /** Common reasons offered as quick picks under "Reason for visit". */
  readonly reasonPicks = ['Fever', 'Cough / cold', 'Follow-up review', 'Lab results review', 'Pain', 'Prescription refill', 'Routine check-up'];

  get isNew(): boolean { return !this.apptid() || this.apptid() === '0'; }
  /** True when apptdate is a real date (a slot id that does not parse is treated as no time yet). */
  get hasSlot(): boolean { return this.apptdate instanceof Date && !isNaN(this.apptdate.getTime()); }
  /** 1 patient → 2 doctor & time → 3 visit details. */
  get step(): number { return !this.hasPatient ? 1 : !this.hasDoctor || !this.hasSlot ? 2 : 3; }

  initials(name: string): string {
    return (name ?? '').replace(/^dr\.?\s+/i, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  }

  /** Quick pick: adds the reason (comma separated) or removes it when picked again. */
  toggleReason(r: string) {
    const parts = this.reason.split(',').map(x => x.trim()).filter(Boolean);
    const i = parts.findIndex(x => x.toLowerCase() === r.toLowerCase());
    if (i >= 0) parts.splice(i, 1); else parts.push(r);
    this.reason = parts.join(', ');
  }
  hasReason(r: string): boolean {
    return this.reason.split(',').some(x => x.trim().toLowerCase() === r.toLowerCase());
  }

  /** New appointment only: pick a different patient. */
  changePatient() {
    if (!this.isNew) return;
    this.patientid.set('0');
    this.dspat = {};
    this.patientPreviewUrl = null;
    this.backToChoose();
  }

  getdrinfo(info: any) {
    this.slotinfo = info?.[0];

    if (!this.slotinfo) {
      return;
    }

    this.drid.set((this.slotinfo['d'] ?? '0').toString());
    this.apptdate = this.utl.parseCompactDateTime(this.slotinfo['i']);
    this.istimeslots = false;

    this.dsdr = this.slotinfo['n'] ? { Doctor: this.slotinfo['n'] } : {};
    this.patdr(this.drid(), 'D');

    this.cdr.detectChanges();
  }

  get image() {
    const data: any = this.paxds();
    if (data?.Img) {
      return data.Img;
    }
    return data?.Gender === 'Male' ? 'male.png' : 'female.png';
  }

  closePatientTab() {
    this.ispatients = false;

    if (!this.hasPatient) {
      this.backToChoose();
    }
  }
}