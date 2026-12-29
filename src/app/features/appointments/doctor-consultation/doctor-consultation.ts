import {
  ChangeDetectorRef,
  Component,
  inject,
  OnChanges,
  OnInit,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  viewChild,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { GHOAppointmentView } from '../../patients/appointment/appointment-view';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { catchError } from 'rxjs';
import { ApptBooking } from '../appointmentbooking/booking';
import { PrescriptionOrder } from '../../pharmacy/order-prescription/prescription/prescription';
import { LabOrder } from '../../laboratory/order-lab-test/laborder';
import { GHOLabAppointmentDetails } from '../../laboratory/patient-lab-order-details/lab-appointment-details';

import { GHODataTable } from '../../../core/controls/table/table';

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TelemedicineComponent } from '../../telemedicine/telemedicine';

import { ShareComponent } from '../../../core/controls/share/share';

import { GhoScribeLauncherService } from '../../ghoscribe/ghoscribe-launcher.service';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { firstValueFrom } from 'rxjs';
import { AppointmentNotes } from '../consultation/components/notes/notes';
import { GHOAppointmentJourneyComponent } from '../consultation/components/appointment-journey/appointment-journey';
import { GHOAiDiagnosisReportComponent } from '../consultation/components/ai-diagnosis/ai-diagnosis-report';
import { PatientSocialHistory } from '../consultation/components/patient-social-history/patient-social-history';
import { PatientFamilyHistory } from '../consultation/components/patient-family-history/patient-family-history';
import { PatietSurgicalHistory } from '../consultation/components/patient-surgical-history/patient-surgical-history';
import { PatientMedicalHistory } from '../consultation/components/patient-medical-history/patient-medical-history';
import { AppointmentSummary } from '../consultation/components/appointment-summary/appointment-summary';
import { LabOrdersListSummary } from '../consultation/components/lab-order-summary/lab-order-summary';
import { ConsultationLabOrders } from '../consultation/consultation-lab-orders';
import { ConsultationPrescriptionOrders } from '../consultation/consultation-prescription-orders';
import { PharmacyOrderSummary } from '../consultation/components/pharmacy-order-summary/pharmacy-order-summary';
import { PatientChart } from '../consultation/patientchart/patientchart';
import { ClinicalIntelligenceComponent } from '../consultation/components/clinical-intelligence/clinical-intelligence';
import { ScribeFrame } from '../consultation/scribe-frame';
import { PatientInfoVerical } from '../../patients/patient-info-vertical/patient-info-vertical';
import { EncounterComponent } from '../../encounter/encounter/encounter.component';
import { ConsultationRadiologyOrders } from './consultation-radiology-order';
import { RadiologyBooking } from '../../radiology/radiology-booking/radiology-booking';
import { RadiologyOrderSummary } from '../consultation/components/radiology-order-summary/radiology-order-summary';
import { ClinicalIntelligence } from '../../encounter/clinical-intelligence/clinical-intelligence';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../core/controls/ui/spinner';
import { ghoToast } from '../../../core/controls/ui/toast';
import { GhoTabs, GhoTab, GhoTabLabel, GhoTabContent } from '../../../core/controls/ui/tabs';
import { GhoDialog } from '../../../core/controls/ui/dialog';


@Component({
  selector: 'doctor-consultations',
  imports: [
    CommonModule, GhoIcon, ReactiveFormsModule, FormsModule, GhoTabs, GhoTab, GhoTabLabel, GhoTabContent,
    GHOAppointmentView, GHODataWindow, GHOLabAppointmentDetails, LabOrder,
    GHOAppointmentJourneyComponent, PrescriptionOrder, ApptBooking, PatientSocialHistory,
    PatientFamilyHistory, PatietSurgicalHistory, PatientMedicalHistory, GHODataTable, AppointmentSummary,
    LabOrdersListSummary, TelemedicineComponent, ConsultationLabOrders, ConsultationPrescriptionOrders,
    PharmacyOrderSummary, ShareComponent, PatientChart, GhoSpinner, PatientInfoVerical,
    ConsultationRadiologyOrders, EncounterComponent, RadiologyBooking, RadiologyOrderSummary,
    ClinicalIntelligence
  ],
  templateUrl: './doctor-consultation.html',
  styleUrls: ['./doctor-consultation.css'],
})
export class DoctorConsultations implements OnInit, OnChanges {
  prescriptionOrderHandle: number = 0;
  private readonly scribe = inject(GhoScribeLauncherService);
  dicomUrl: SafeResourceUrl;
  constructor(
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
  ) { }
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  scribeUrl: string = '';
  res: ghoresult = new ghoresult();
  selectedIndex = 0;
  consultationKey = '0';
  patientid: string = '0';
  readonly aptid = input<string>('0');
  loading: boolean = false;
  labOrderHandle: number = 0;
  visitkey: string = '0';
  edittitle: string = '';
  labOrderID: string = '0';
  isAppointment: boolean = false;
  isEdit: boolean = false;
  isLabAppointment: boolean = false;
  isprescription: boolean = false;
  islaborder: boolean = false;
  allergyhandle: number = 0;
  documenthandle: number = 0;
  medhandle: number = 0;
  inshandle: number = 0;
  vitalshandle: number = 0;
  notehandle: number = 0;
  contacthandle: number = 0;
  noteshandle: number = 0;
  isnoteedit: boolean = false;
  isAppointmentJourney: boolean = false;
  isbooking: boolean = false;
  currentnote: string = '';
  editoj = viewChild<GHODataWindow>('editoj');
  ds = [];
  parsedData: any = null;
  notes: Record<string, any> = {};
  isPatientSocialHistory: boolean = false;
  isPatientFamilyHistory: boolean = false;
  isPatientSurgicalHistory: boolean = false;
  isPatientMedicalHistory: boolean = false;
  appointmentInfo: any = {};
  medicalHistoryHandle = 0;
  surgicalHistoryHandle = 0;
  socialHistoryHandle = 0;
  familyHistoryHandle = 0;
  edittag = '';
  doctorId: string = '0';
  isFollowUp: boolean = false;
  isRefferal: boolean = false;
  isSummary: boolean = false;
  isLabOrderPrint: boolean = false;
  isPharmacyOrderPrint: boolean = false;
  isShareLabOrder: boolean = false;
  isSharePrescriptionOrder: boolean = false;
  isMessage: boolean = false;
  ddtl: any[] = [];
  labOrders: any[] = [];
  telemedicineEnabled = false;
  showTelemedicine = false;
  noteSaveSuccessHandle = 0;
  prescriptionOrderID: string = '0';
  userRole = (sessionStorage.getItem('rol') ?? '').trim().toUpperCase();
  showCompleteConfirm = false;
  isCompleting = false;
  radiologyOrderHandle: number = 0;
  radiologyOrderID: string = '0';
  isRadiologyOrder: boolean = false;
  isRadiologyOrderPrint: boolean = false;
  isShareRadiologyOrder: boolean = false;

  @ViewChild('confirmDialog') confirmDialog!: TemplateRef<any>;
  private dialog = inject(GhoDialog);

  consultationClicked(key: string): void {
    this.consultationKey = key;
    this.selectedIndex = 1;
  }
  joinVideoCall(): void {
    this.showTelemedicine = true;
    this.cdr.detectChanges();
  }

  onSigned(e: any) {
    //
  }

  onTelemedicineEnded(): void {
    this.showTelemedicine = false;
    this.cdr.detectChanges();

  }

  onTelemedicineMinimized(): void {
    this.showTelemedicine = false;
    this.cdr.detectChanges();

  }

  async loadData() {
    try {
      this.loading = true;
      const obs = await this.utl.view(this.aptid(), 'visits', '1');
      obs.subscribe({
        next: (res: any) => {
          const data = res?.[0]?.[0];
          if (data?.aapt) {
            this.parsedData = JSON.parse(data.aapt);
            this.appointmentInfo = this.parsedData?.ApptInfo?.[0] || {};
            this.telemedicineEnabled = Number(this.appointmentInfo?.Telemedicine) === 1;
            this.doctorId = this.appointmentInfo?.di?.toString() ?? '0';
            this.patientid = this.parsedData['ApptInfo'][0]['Alt'];
            this.notes = this.parsedData['ApptInfo'][0];
            this.scribeUrl = this.patientid ? this.patientid.trim() + "-~-~-" + this.srv.getsession('t') : '';
            this.loading = false;
            this.cdr.detectChanges();
          }
          this.cdr.detectChanges();
        },
        error: (err) => { this.loading = false; },
      });
    } catch (err) { this.loading = false; }
  }
  laborderactions(e: any) {
    this.labOrderID = e[1];
    switch (e[0]) {
      case 'new':
        this.labOrderID = '0';
        this.islaborder = true
        break;
      case 'edit':
        this.islaborder = true
        break;
      case 'print':
        this.isLabOrderPrint = true
        break;
      case 'share':
        this.isShareLabOrder = true
        break;
    }
    this.labOrderHandle = Math.random() * 200;
  }

  prescriptionorderactions(e: any) {
    this.prescriptionOrderID = e[1];
    switch (e[0]) {
      case 'new':
        this.prescriptionOrderID = '0';
        this.isprescription = true
        break;
      case 'edit':
        this.isprescription = true
        break;
      case 'print':
        this.isPharmacyOrderPrint = true
        break;
      case 'share':
        this.isSharePrescriptionOrder = true
        break;
    }
    this.prescriptionOrderHandle = Math.random() * 3000;
  }


  radiologyAction(e: any) {
    this.radiologyOrderID = e[1];

    switch (e[0]) {
      case 'new':
        this.radiologyOrderID = '0';
        this.isRadiologyOrder = true;
        break;

      case 'edit':
        this.isRadiologyOrder = true;
        break;

      case 'print':
        this.isRadiologyOrderPrint = true;
        break;

      case 'share':
        this.isShareRadiologyOrder = true;
        break;
    }

    this.radiologyOrderHandle = Math.random() * 200;
  }

  onRadiologyOrderSaveSuccess() {
    this.radiologyOrderHandle = Math.random();
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['aptid']) {
      if (changes['aptid'].currentValue != undefined && changes['aptid'].currentValue !== null) {
        if (changes['aptid'].currentValue != changes['aptid'].previousValue) {
          this.showTelemedicine = false;
          this.loadData();
          this.noteshandle = Math.random();
          this.prescriptionOrderHandle = Math.random() * 3000;
          this.labOrderHandle = Math.random() * 324;
          this.cdr.detectChanges();
        }
      }
    }
  }

  openPatientMessage(): void {
    this.isMessage = true;
  }

  ngOnInit() {
  }

  showschedule() {
    this.isbooking = true;
    this.cdr.detectChanges();
  }

  openlab(v: string) { }



  editnotes(e: { note: string; value: string }): void {
    this.isEdit = false;
    this.currentnote = e.note;
    this.notes[this.currentnote] = e.value;
    this.savenote();
  }

  savenote() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.aptid() });
    this.tv.push({ T: 'dk2', V: '9' });
    this.tv.push({ T: 'c1', V: this.currentnote });
    this.tv.push({ T: 'c2', V: this.notes[this.currentnote] });
    this.tv.push({ T: 'c10', V: '10' });
    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Consultation',
            'e',
            err?.message ?? 'Save failed. Please try again.',
          );
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          ghoToast(this.currentnote + ' saved successfully. ref # : ' + r.Info, 'success', 3000);
          this.notehandle = Math.random();
          this.noteSaveSuccessHandle++;
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Consultation', 'w', this.res.Info);
        }
      });
  }

  examinationItems = [
    { name: 'Vitals', checked: false },
    { name: 'General Examination', checked: false },
    { name: 'Systemic Examination', checked: false },
    { name: 'Cardiovascular', checked: false },
    { name: 'Respiratory', checked: false },
    { name: 'Abdomen', checked: false },
    { name: 'CNS', checked: false },
    { name: 'Musculoskeletal', checked: false },
    { name: 'Skin', checked: false },
  ];

  onQuickAction(action: string): void {
    switch (action) {
      case 'lab':
        this.labOrderID = '0';
        this.labOrderHandle = 0;
        this.islaborder = true;
        break;
      case 'prescription':
        this.isprescription = true;
        break;
      case 'journey':
        this.isAppointmentJourney = true;
        break;
      case 'referral':
        this.openRefferal();
        break;
      case 'follow-up':
        this.openFollowUp();
        break;
      case 'summary':
        this.openAppointmentSummary();
        break;
      case 'complete':
        this.completeAppointment();
        break;
      default:
        return;
    }
  }



  openedit(t: string, ti: string, k: any): void {
    this.editoj()?.retrievedata(t, ti, k.toString(), this.patientid);
    this.isEdit = true;
    this.edittitle = ti;
    this.edittag = t;

  }

  openvisit(k: any): void {
    this.visitkey = k.toString();
    this.isAppointment = true;
  }

  openLabAppointment(t: string, ti: string, k: any): void {
    this.labOrderID = k['LabOrderID'];
    this.edittitle = ti;
    this.isLabAppointment = true;
    this.cdr.detectChanges();
  }

  openAddComplaint() { }

  openEditComplaint() { }

  openSocialHistory() {
    this.isPatientSocialHistory = true;
  }

  openPatientFamilyHistory() {
    this.isPatientFamilyHistory = true;
  }

  openPatientSurgicalHistory() {
    this.isPatientSurgicalHistory = true;
  }

  openPatientMedicalHistory() {
    this.isPatientMedicalHistory = true;
  }

  onSaveSuccess(event: any) {
    if (this.edittag === 'medicalhistory' || event === 'medicalhistory') {
      this.medicalHistoryHandle = Math.random();
      this.isPatientMedicalHistory = false
    }
    if (this.edittag === 'surgicalhistory' || event === 'surgicalhistory') {
      this.surgicalHistoryHandle = Math.random();
      this.isPatientSurgicalHistory = false;
    }
    if (this.edittag === 'familyhistory' || event === 'familyhistory') {
      this.familyHistoryHandle = Math.random();
      this.isPatientFamilyHistory = false;
    }
    if (this.edittag === 'socialhistory' || event === 'socialhistory') {
      this.socialHistoryHandle = Math.random();
      this.isPatientSocialHistory = false;
    }
    this.isEdit = false;
  }


  openFollowUp(): void {
    this.isFollowUp = true;
    this.cdr.detectChanges();
  }

  openRefferal(): void {
    this.isRefferal = true;
    this.cdr.detectChanges();
  }

  openAppointmentSummary(): void {
    this.isSummary = true;
    this.cdr.detectChanges();
  }

  openLabOrderList() {
    this.isLabOrderPrint = true
  }


  getLabOrderList() {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.aptid() });
    this.tv.push({ T: 'c2', V: '5' });
    this.tv.push({ T: 'c10', V: '17' });
    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Lab Test', 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          const labsString = r.Data?.[0]?.[0]?.labs;
          if (labsString) {
            try {
              this.labOrders = JSON.parse(labsString);
              this.ddtl = this.labOrders.flatMap((order: any) =>
                order.tests.map((test: any) => ({
                  TestName: test.testName,
                  RateAmount: test.rateAmount,
                  LabStatus: test.labStatus,
                  OrderID: order.orderID,
                  OrderDate: order.orderDate
                }))
              );
            } catch (error) {
              console.error('Error parsing lab orders:', error);
              this.ddtl = [];
            }
          } else {
            this.labOrders = [];
            this.ddtl = [];
          }
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Lab Test', 'w', this.res.Info);
        }
      });
  }
  onLabOrderSaveSuccess() {
    this.labOrderHandle = Math.random();
    this.cdr.detectChanges();
  }

  onPrescriptionSaveSuccess() {
    this.prescriptionOrderHandle++;
    this.isprescription = false;
    this.cdr.detectChanges();
  }


  closePrescriptionSheet(): void {
  this.isprescription = false;
  this.prescriptionOrderHandle++;
  this.cdr.detectChanges();
}

  closeFollowUp() {
    this.isFollowUp = false;
    this.cdr.detectChanges();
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

}
