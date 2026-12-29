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
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { ApptBooking } from '../../appointments/appointmentbooking/booking';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOAppointmentView } from '../../patients/appointment/appointment-view';
import { GHOLabAppointmentDetails } from '../../laboratory/patient-lab-order-details/lab-appointment-details';
import { LabOrder } from '../../laboratory/order-lab-test/laborder';
import { PrescriptionOrder } from '../../pharmacy/order-prescription/prescription/prescription';
import { AppointmentSummary } from '../consultation/components/appointment-summary/appointment-summary';
import { LabOrdersListSummary } from '../consultation/components/lab-order-summary/lab-order-summary';
import { PharmacyOrderSummary } from '../consultation/components/pharmacy-order-summary/pharmacy-order-summary';
import { ShareComponent } from '../../../core/controls/share/share';
import { MessageComponent } from '../../message/message';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { firstValueFrom } from 'rxjs';
import { DischargePatientComponent } from '../../in-patients/components/discharge-patient/discharge-patient';
import { RadiologyBooking } from '../../radiology/radiology-booking/radiology-booking';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDialog } from '../../../core/controls/ui/dialog';
type DialogType = 'payment' | 'note' | null;
@Component({
  selector: 'consultation-actions',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, ApptBooking, GHOAppointmentView, GHOLabAppointmentDetails, LabOrder, PrescriptionOrder, AppointmentSummary, LabOrdersListSummary, PharmacyOrderSummary, ShareComponent, MessageComponent, DischargePatientComponent, RadiologyBooking],
  templateUrl: './consultation-actions.html',
  styleUrl: './consultation-actions.scss'
})
export class ConsultationActions implements OnChanges, OnInit {

  onLabOrderSaveSuccess() {
    this.labOrderHandle = Math.random();
    this.cdr.detectChanges();
  }

  onPrescriptionSaveSuccess() {
    this.prescriptionOrderHandle++;
    this.isprescription = false;
    this.cdr.detectChanges();
  }
  closePrescriptionSheet() {
    this.isprescription = false;
    this.prescriptionOrderHandle++;
    this.cdr.detectChanges();
  }

  closeFollowUp() {
    this.isFollowUp = false;
    this.cdr.detectChanges();
  }

  private cdr = inject(ChangeDetectorRef);
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  private dialog = inject(GhoDialog);
  pat: any = {};
  apttime = '';
  ins: any[] = [];
  con: any[] = [];
  readonly pathandle = input<any>(0);
  readonly patid = input<string>('0');
  readonly aptid = input<string>("0");
  readonly drid = input<string>("0");
  readonly patname = input<string>("<< invalid patient >>");
  readonly admissionid = input<string>("0");
  readonly isInpatient = input<boolean>(false);
  @Output() quickactions = new EventEmitter<string>();
  @Output() messagePatientEvent = new EventEmitter<void>();

  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  image: string | null = null;
  documentTypeId = '1';
  editoj = viewChild<GHODataWindow>('editoj');
  isEdit = false;
  isAppointment = false;
  edittitle = '';
  visitkey = '0';
  isbooking = false;
  aptinfo: [] = [];
  prescriptionOrderHandle: number = 0;
  isLabAppointment: any;
  labOrderID: any;
  radiologyOrderID: any;
  islaborder: any;
  labOrderHandle: any;
  isprescription: any;
  prescriptionOrderID: any;
  isAppointmentJourney: any;
  patientid: any;
  isPatientSocialHistory: any;
  isPatientFamilyHistory: any;
  isPatientSurgicalHistory: any;
  isPatientMedicalHistory: any;
  isFollowUp: any;
  doctorId: string;
  isRefferal: any;
  isSummary: any;
  isLabOrderPrint: any;
  isPharmacyOrderPrint: any;
  isShareLabOrder: any;
  isSharePrescriptionOrder: any;
  isMessage: any;
  messagePatientID: any;
  messagePatientName: any;
  isDischargeProposal: boolean = false;
  isRadiologyBooking: boolean = false;

  get pataltString(): string {
    return String(this.patid() ?? '');
  }

  get bookingPatientId(): string {
    return String(
      this.pat?.['ID'] ??
      this.pat?.['Patient ID'] ??
      this.pat?.['PatientID'] ??
      this.pat?.['Patient Id'] ??
      this.patid() ??
      '0'
    );
  }


  completeAppointment(): void {
    this.dialog.open(ReusableDialogComponent, {
      bare: true,
      width: '480px',
      maxWidth: '100%',
      disableClose: true,
      data: {
        title: 'Complete Appointment',
        message: 'Are you sure you want to complete this appointment? Once completed, the appointment status will be updated.',
        type: 'question',
        confirmText: 'Complete',
        cancelText: 'Cancel',
        onConfirm: async () => {
          return await this.completeAppointmentAPI();
        }
      }
    });
  }

  messagePatient(): void {
    this.messagePatientEvent.emit();
  }

  activeDialog = signal<DialogType>(null);
  paymentDraft: any = {
    amount: 0,
    reference: ''
  };

  noteDraft: any = {
    note: ''
  };

  get paymentDue(): number {
    return Number(
      this.pat?.['due'] ??
      this.pat?.['Due'] ??
      0
    );
  }

  ngOnInit(): void {
  }

  async completeAppointmentAPI(): Promise<boolean> {
    this.tv = [
      { T: 'dk1', V: this.aptid() },
      { T: 'c10', V: '14' }
    ];
    try {
      const r: any = await firstValueFrom(
        this.srv.getdata('appointment', this.tv)
      );
      this.res = r;
      if (r.Status === 1) {
        this.utl.snaksucess(
          r.Data?.[0]?.[0]?.msg || 'Appointment completed successfully.'
        );
        return true;
      }

      this.srv.openDialog(
        'Appointment',
        'w',
        r.Info || 'Unable to complete appointment.'
      );

      return false;

    } catch (err: any) {
      this.srv.openDialog(
        'Appointment',
        'e',
        err?.message ?? 'Unable to complete appointment. Please try again.'
      );

      return false;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patid']) {
      const id = String(this.patid() ?? '').trim();
      if (id && id !== '0') {
        //this.getp();
        this.cdr.detectChanges();
      }
      else {
        this.pat = [];
        this.con = [];
        this.ins = [];
        this.cdr.detectChanges();
      }
    }

    if (changes['pathandle'] && this.pathandle()) {
      this.cdr.detectChanges();
    }
  }


  getp(): void {
    this.pat = [];
    this.con = [];
    this.ins = [];
    this.aptinfo = [];
    const patid = this.patid();
    const aptid = this.aptid();
    if ((patid == undefined || patid == null || patid == "" || patid == "0") &&
      (aptid == undefined || aptid == null || aptid == "" || aptid == "0")) {
      this.cdr.detectChanges();
      return;
    }
    this.tv = [
      { T: 'dk1', V: patid },
      { T: 'dk2', V: aptid },
      { T: 'c10', V: '19' },
      { T: 'c2', V: '1' }
    ];
    this.srv.getdata('helper', this.tv).subscribe({
      next: (r: any) => {
        this.res = r;
        if (r?.Status == 1 && r.Data?.[0]?.[0]) {
          this.pat = r.Data[0][0];
          this.con = r.Data[1] ?? [];
          this.ins = r.Data[2] ?? [];
          this.aptinfo = r.Data[3][0];
          this.image = this.pat?.['Img'] ?? null;
          if (this.aptid().length > 2 || this.admissionid() != '0') {
          }
          else {
          }
          this.cdr.markForCheck();
          this.cdr.detectChanges();

        } else {
          console.warn('Unable to load patient information:', r?.Info);
        }
      },

      error: (err: any) => {
        console.error('Patient information loading error:', err);
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to load patient information.'
        );
      }
    });
  }
  editProfile(): void {
    const id = String(
      this.pat?.['ID'] ??
      this.patid() ??
      '0'
    );
    this.openSheet(
      'patient',
      'Patient',
      id
    );
  }

  addInsurance(): void {
    this.openSheet(
      'insurance',
      'Insurance',
      'xx'
    );
  }

  editInsurance(insurance: any): void {
    const id = String(
      insurance?.['ID'] ??
      insurance?.['id'] ??
      '0'
    );

    this.openSheet(
      'insurance',
      'Insurance',
      id
    );
  }

  addContact(): void {
    this.openSheet(
      'patcontacts',
      'Emergency Contact',
      'xx'
    );
  }

  editContact(contact: any): void {
    const id = String(
      contact?.['ID'] ??
      '0'
    );
    this.openSheet(
      'patcontacts',
      'Emergency Contact',
      id
    );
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
        this.getp();
        break;
      case 'insurance':
        this.getp();
        break;
      case 'patcontacts':
        this.getp();
        break;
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

  pay(): void {
    this.paymentDraft = {
      amount: this.paymentDue,
      reference: ''
    };

    this.activeDialog.set('payment');
  }


  notes(): void {
    this.noteDraft = {
      note: ''
    };
    this.activeDialog.set('note');
  }

  closeDialog(): void {
    this.activeDialog.set(null);
  }
  saveDialog(): void {
    if (this.activeDialog() === 'payment') {
      console.log('Payment details:', this.paymentDraft);
    } else if (this.activeDialog() === 'note') {
      console.log('Patient note:', this.noteDraft);
    }
    this.closeDialog();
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

  openDischargeProposal(): void {
    const admissionid = this.admissionid();
    if (!admissionid || admissionid === '0') {
      this.srv.openDialog('Discharge', 'w', 'Invalid admission ID');
      return;
    }
    this.isDischargeProposal = true;
  }

  onRadiologyOrderSaveSuccess(): void {
    this.cdr.detectChanges();
  }

}
