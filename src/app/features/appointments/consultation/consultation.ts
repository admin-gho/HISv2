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
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';

import { GHOPatientDetailsComponent } from '../../patients/patient-details/patient-details';
import { VitalsComponent } from './components/recent-vitals/vitals';
import { GHOAppointmentView } from '../../patients/appointment/appointment-view';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOClinicalNoteCard } from './components/clinical-note-card/clinical-note-card';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { AppointmentNotes } from './components/notes/notes';
import { catchError } from 'rxjs';
import { GHOAppointmentJourneyComponent } from './components/appointment-journey/appointment-journey';
import { GHOAiDiagnosisReportComponent } from './components/ai-diagnosis/ai-diagnosis-report';
import { ApptBooking } from '../appointmentbooking/booking';
import { PrescriptionOrder } from '../../pharmacy/order-prescription/prescription/prescription';
import { LabOrder } from '../../laboratory/order-lab-test/laborder';
import { GHOLabAppointmentDetails } from '../../laboratory/patient-lab-order-details/lab-appointment-details';
import { GHOExpandableTestCardComponent } from '../../laboratory/patient-lab-order-list/expandable-lab-card';
import { PatientSocialHistory } from './components/patient-social-history/patient-social-history';
import { PatientFamilyHistory } from './components/patient-family-history/patient-family-history';
import { PatietSurgicalHistory } from './components/patient-surgical-history/patient-surgical-history';
import { PatientMedicalHistory } from './components/patient-medical-history/patient-medical-history';
import { GHODataTable } from '../../../core/controls/table/table';
import { AppointmentSummary } from './components/appointment-summary/appointment-summary';
import { LabOrdersListSummary } from './components/lab-order-summary/lab-order-summary';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TelemedicineComponent } from '../../telemedicine/telemedicine';
import { ConsultationLabOrders } from "./consultation-lab-orders";
import { ConsultationPrescriptionOrders } from "./consultation-prescription-orders";
import { PharmacyOrderSummary } from './components/pharmacy-order-summary/pharmacy-order-summary';
import { ShareComponent } from '../../../core/controls/share/share';
import { PatientChart } from './patientchart/patientchart';
import { ClinicalIntelligenceComponent } from './components/clinical-intelligence/clinical-intelligence';
import { GhoScribeLauncherService } from '../../ghoscribe/ghoscribe-launcher.service';
import { PrxScribe } from '../../ghoscribe/scribe';
import { firstValueFrom } from 'rxjs';
import { MessageComponent } from '../../message/message';
import { DoctorConsultations } from '../doctor-consultation/doctor-consultation';
import { ScribeFrame } from './scribe-frame';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';
import { GhoTabs, GhoTab, GhoTabLabel, GhoTabContent } from '../../../core/controls/ui/tabs';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { GhoDialog } from '../../../core/controls/ui/dialog';

@Component({
  selector: 'consultations',
  standalone: true,
  imports: [ScribeFrame, CommonModule, GhoIcon, ReactiveFormsModule, FormsModule, GhoTabs, GhoTab, GhoTabLabel, GhoTabContent, GHOPatientDetailsComponent, GHOAppointmentView, GHODataWindow, GHOLabAppointmentDetails, AppointmentNotes, LabOrder, GHOAppointmentJourneyComponent, GHOAiDiagnosisReportComponent, PrescriptionOrder, ApptBooking, PatientSocialHistory, PatientFamilyHistory, PatietSurgicalHistory, PatientMedicalHistory, GHODataTable, AppointmentSummary, LabOrdersListSummary, TelemedicineComponent, ConsultationLabOrders, ConsultationPrescriptionOrders, PharmacyOrderSummary, ShareComponent, PatientChart, ClinicalIntelligenceComponent, PrxScribe, MessageComponent, DoctorConsultations],
  templateUrl: './consultation.html',
  styleUrls: ['./consultation.css'],
})
export class Consultations implements OnInit, OnChanges {
  prescriptionOrderHandle: number = 0;
  private readonly scribe = inject(GhoScribeLauncherService);
  dicomUrl: SafeResourceUrl;
  constructor(
    private sanitizer: DomSanitizer,
    private cdr: ChangeDetectorRef,
  ) { this.dicomUrl = this.sanitizer.bypassSecurityTrustResourceUrl('http://dicom.prx.care/'); }
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  selectedIndex = 0;
  consultationKey = '0';
  patientid: string = '';
  readonly aptid = input<string>('0');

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
  userRole = (sessionStorage.getItem('rol') ?? '')
    .replaceAll('"', '')
    .trim()
    .toUpperCase();
  showCompleteConfirm = false;
  isCompleting = false;
  messagePatientID = 0;
  messagePatientName = '';
  @ViewChild('confirmDialog') confirmDialog!: TemplateRef<any>;

  private dialog = inject(GhoDialog);
  scribeUrl: string = '';
  consultationClicked(key: string): void {
    this.consultationKey = key;
    this.selectedIndex = 1;
  }
  joinVideoCall(): void {
    this.showTelemedicine = true;
    this.cdr.detectChanges();
  }


  onTelemedicineEnded(): void {
    this.showTelemedicine = false;
    this.cdr.detectChanges();

  }

  onTelemedicineMinimized(): void {
    this.showTelemedicine = false;
    this.cdr.detectChanges();

  }

  actions(v: any) {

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

  openPatientMessage(data: { patientID: number; patientName: string }): void {
    this.messagePatientID = data.patientID;
    this.messagePatientName = data.patientName;
    this.isMessage = true;
  }
  ngOnInit() {
    console.log("this.userRole", this.userRole)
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

  async loadData() {
    try {
      const obs = await this.utl.view(this.aptid(), 'visits', '1');
      obs.subscribe({
        next: (res: any) => {
          const data = res?.[0]?.[0];
          if (data?.aapt) {
            this.parsedData = JSON.parse(data.aapt);
            this.appointmentInfo = this.parsedData?.ApptInfo?.[0] || {};
            this.telemedicineEnabled = Number(this.appointmentInfo?.Telemedicine) === 1;
            this.cdr.detectChanges();
            this.doctorId = this.appointmentInfo?.di?.toString() ?? '0';
            this.patientid = this.parsedData['ApptInfo'][0]['Alt'];
            this.notes = this.parsedData['ApptInfo'][0];
            this.scribeUrl = this.patientid ? this.patientid.trim() + "-~-~-" + this.srv.getsession('t') : '';

            this.cdr.detectChanges();
          }
          this.cdr.detectChanges();
        },
        error: (err) => { },
      });
    } catch (err) { }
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
  closePrescriptionSheet() {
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
