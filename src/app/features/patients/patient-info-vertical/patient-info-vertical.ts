import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  signal,
  viewChild,
  computed,
  input, model
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { ApptBooking } from '../../appointments/appointmentbooking/booking';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult } from '../../../model/ghomodel';
import { ConsultationActions } from '../../appointments/consultation-actions/consultation-actions';
import { MessageComponent } from '../../message/message';
import { GHOAppointmentJourneyComponent } from '../../appointments/consultation/components/appointment-journey/appointment-journey';
import { GhoIcon } from '../../../core/controls/ui/icon';

type DialogType = 'payment' | null;

@Component({
  selector: 'patient-info-vertical',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, FileUpload, GHODataWindow, ApptBooking, ConsultationActions, MessageComponent, GHOAppointmentJourneyComponent],
  templateUrl: './patient-info-vertical.html',
  styleUrl: './patient-info-vertical.scss'
})
export class PatientInfoVerical implements OnChanges, OnInit {

  private cdr = inject(ChangeDetectorRef);
  srv = inject(GHOService);
  utl = inject(GHOUtitity);

  pat: any = {};
  apttime = '';
  ins: any[] = [];
  con: any[] = [];

  readonly pathandle = input<any>(0);
  readonly patid = input<string>('0');
  readonly aptid = input<string>('0');
  readonly admissionid = input<string>('0');
  readonly source = input<string>('');
  readonly showActions = model<boolean>(false);
  readonly drname = input<string>('');
  readonly drphone = input<string>('');
  @Output() quickactions = new EventEmitter<string>();
  @Output() messagePatientEvent = new EventEmitter<void>();
  @Output() dischargeClicked = new EventEmitter<void>();
  @Output() patientDetailsLoaded = new EventEmitter<any>();
  readonly isInpatient = input<boolean>(false);

  res: ghoresult = new ghoresult();
  image: string | null = null;
  documentTypeId = '1';
  editoj = viewChild<GHODataWindow>('editoj');

  isEdit: boolean = false;
  isAppointment: boolean = false;
  edittitle: string = '';
  visitkey = '0';
  isbooking: boolean = false;
  aptinfo: any = [];
  isMessage: boolean = false;
  messagePatientID: string = '';
  messagePatientName: string = '';
  isNoteDialogOpen: boolean = false;
  doctorID: string = '0';
  isAppointmentJourney: boolean = false;
  loading: boolean = false;
  activeDialog = signal<DialogType>(null);
  paymentDraft: any = {
    amount: 0,
    reference: ''
  };

  showCompleteConfirm: boolean = false;
  private patientRequestId = 0;
  user = computed(() => {
    this.srv.loginStamp();
    return {
      name: this.srv.getsession('n'),
      role: this.srv.getsession('rol').trim().replace(" ", "")
    };
  });

  private closeAllSheets(): void {
    this.isbooking = false;
    this.isEdit = false;
    this.isMessage = false;
    this.isNoteDialogOpen = false;
    this.activeDialog.set(null);
  }

  get pataltString(): string {
    return String(this.patid() ?? '');
  }

  get bookingPatientId(): string {
    return String(
      this.pat?.['MRN'] ??
      this.pat?.['ID'] ??
      this.pat?.['Patient ID'] ??
      this.pat?.['PatientID'] ??
      this.pat?.['Patient Id'] ??
      this.patid() ??
      '0'
    );
  }

  get paymentDue(): number {
    return Number(
      this.pat?.['due'] ??
      this.pat?.['Due'] ??
      0
    );
  }

  ngOnInit(): void {
  }

  ngOnChanges(changes: SimpleChanges): void {
    const appointmentChanged = !!changes['aptid'];
    const patientChanged = !!changes['patid'];
    if (appointmentChanged) {
      this.patientRequestId++;
      this.loading = true;
      this.pat = {};
      this.con = [];
      this.ins = [];
      this.aptinfo = [];
      this.image = null;
      this.doctorID = '0';
      this.showActions.set(false);
      this.closeAllSheets();
      this.isAppointmentJourney = false;
    }
    if (patientChanged) {
      this.closeAllSheets();
      const id = String(this.patid() ?? '').trim();
      if (id && id !== '0') {
        this.getp();
      } else {
        this.patientRequestId++;
        this.pat = {};
        this.con = [];
        this.ins = [];
        this.aptinfo = [];
        this.image = null;
        this.showActions.set(false);
        this.loading = appointmentChanged;
      }
    } else if (appointmentChanged) {
      const id = String(this.patid() ?? '').trim();

      if (id && id !== '0') {
        this.getp();
      }
    }

    if (changes['pathandle'] && this.pathandle()) {
      this.showActions.set(false);
    }

    this.cdr.detectChanges();
  }

  messagePatient(): void {
    this.messagePatientEvent.emit();
  }

  notes(): void {
    if (!this.pat?.['MRN']) {
      this.srv.openDialog(
        'Patient Notes',
        'w',
        'Patient MRN not found.'
      );
      return;
    }
    this.isNoteDialogOpen = true;
  }

  closeNoteDialog(): void {
    this.isNoteDialogOpen = false;
    this.cdr.detectChanges();
  }

  onNoteSaved(): void {
    this.isNoteDialogOpen = false;
    this.cdr.detectChanges();
  }

  pay(): void {
    this.paymentDraft = {
      amount: this.paymentDue,
      reference: ''
    };
    this.activeDialog.set('payment');
  }

  closeDialog(): void {
    this.activeDialog.set(null);
  }

  saveDialog(): void {
    if (this.activeDialog() === 'payment') {
      console.log('Payment details:', this.paymentDraft);
      this.closeDialog();
    }
  }

  getp(): void {
    const requestId = ++this.patientRequestId;
    const patientId = String(this.patid() ?? '').trim();
    const appointmentId = String(this.aptid() ?? '0');

    this.loading = true;
    this.pat = {};
    this.con = [];
    this.ins = [];
    this.aptinfo = [];
    this.image = null;
    this.doctorID = '0';

    if (!patientId || patientId === '0') {
      this.loading = false;
      this.cdr.detectChanges();
      return;
    }
    const tv = [
      { T: 'dk1', V: patientId },
      { T: 'dk2', V: appointmentId },
      { T: 'c10', V: '19' },
      { T: 'c2', V: '1' },
      { T: 'c3', V: this.source() }
    ];
    this.srv.getdata('helper', tv).subscribe({
      next: (r: any) => {
        if (
          requestId !== this.patientRequestId ||
          patientId !== String(this.patid() ?? '').trim() ||
          appointmentId !== String(this.aptid() ?? '0')
        ) {
          return;
        }

        this.res = r;

        console.log('PATIENT API RESPONSE:', r);

        if (r?.Status == 1 && r.Data?.[0]?.[0]) {
          this.pat = r.Data[0][0];

          this.con = r.Data[1] ?? [];
          this.ins = r.Data[2] ?? [];
          this.aptinfo = r.Data[3]?.[0] ?? [];

          this.doctorID = String(this.aptinfo?.['DoctorID'] ?? '0');
          this.image = this.pat?.['Img'] ?? null;

          // DEBUG LOGS
          console.log('PATIENT DETAILS:', this.pat);
          console.log('PATIENT MRN:', this.pat?.['MRN']);
          console.log('PATIENT IMAGE URL:', this.pat?.['Img']);

          this.showActions.set((appointmentId.length > 2 || this.admissionid() !== '0') &&
            this.user().role === 'D');

          this.patientDetailsLoaded.emit(this.pat);

        } else {
          console.log('Patient details not found:', r);

          this.pat = {};
          this.con = [];
          this.ins = [];
          this.aptinfo = [];
          this.image = null;
          this.showActions.set(false);
          this.patientDetailsLoaded.emit(null);
        }

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        if (requestId !== this.patientRequestId) {
          return;
        }
        this.pat = {};
        this.con = [];
        this.ins = [];
        this.aptinfo = [];
        this.image = null;
        this.showActions.set(false);

        this.loading = false;
        console.error('Patient information loading error:', err);
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to load patient information.'
        );
        this.cdr.detectChanges();
      }
    });
  }
  editProfile(): void {
    const id = String(
      this.pat?.['ID'] ??
      this.patid() ??
      '0'
    );
    this.openSheet('patient', 'Patient', id);
  }

  addInsurance(): void {
    this.openSheet('insurance', 'Insurance', 'xx');
  }

  editInsurance(insurance: any): void {
    const id = String(
      insurance?.['ID'] ??
      insurance?.['id'] ??
      '0'
    );
    this.openSheet('insurance', 'Insurance', id);
  }

  addContact(): void {
    this.openSheet('patcontacts', 'Emergency Contact', 'xx');
  }

  editContact(contact: any): void {
    const id = String(
      contact?.['ID'] ??
      '0'
    );
    this.openSheet('patcontacts', 'Emergency Contact', id);
  }

  private openSheet(
    tag: string,
    title: string,
    key: string
  ): void {
    const patientId = String(
      this.pat?.['ID'] ??
      this.patid() ??
      '0'
    );
    this.edittitle = title;
    this.isEdit = true;
    this.cdr.detectChanges();
    this.editoj()?.retrievedata(
      tag,
      title,
      key,
      patientId
    );
  }

  closeEditSheet(): void {
    this.isEdit = false;
  }

  onSheetSaveSuccess(d: any): void {
    this.isEdit = false;
    const tag = String(d?.[1] ?? '');
    switch (tag) {
      case 'patient':
      case 'insurance':
      case 'patcontacts':
      default:
        this.getp();
        break;
    }
    this.cdr.detectChanges();
  }

  addAppointment(): void {
    this.edittitle = 'Schedule Appointment';
    this.isbooking = true;
  }

  closeAppointment(): void {
    this.isbooking = false;
  }

  onPatientPreviewChanged(url: string | null): void {
    this.image = url;
    this.cdr.detectChanges();
  }

  onPatientImageUploaded(success: boolean): void {
    if (success) {
      this.getp();
    }
  }

  get patientImage(): string {
    if (this.image) {
      return this.image;
    }
    if (this.pat?.['Img']) {
      return this.pat['Img'];
    }
    return this.pat?.['Gender'] === 'Male'
      ? 'male.png'
      : 'female.png';
  }

  OpenMessage(): void {
    const patientId = this.pat?.['MRN'];
    if (!patientId) {
      this.srv.openDialog(
        'Message',
        'w',
        'Patient MRN not found.'
      );
      return;
    }
    this.messagePatientID = String(patientId);
    this.messagePatientName = this.pat?.['Patient'] ?? '';
    this.isMessage = true;
    this.cdr.detectChanges();
  }

  closeMessage(): void {
    this.isMessage = false;
  }

  onDischargeClick(): void {
    this.dischargeClicked.emit();
  }

  openAppointmentJourney(): void {
    const aptid = this.aptid();
    if (!aptid || aptid === '0') {
      this.srv.openDialog(
        'Appointment Journey',
        'w',
        'Appointment ID not found.'
      );
      return;
    }

    this.isAppointmentJourney = true;
    this.cdr.detectChanges();
  }
}
