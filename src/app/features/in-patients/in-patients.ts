import { ChangeDetectorRef, Component, inject, OnInit, viewChild, input, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHODataTable } from '../../core/controls/table/table';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { IPSchedule } from './ipschedule/ipschedule';
import { ConsultationLabOrders } from '../appointments/consultation/consultation-lab-orders';
import { LabOrder } from '../laboratory/order-lab-test/laborder';
import { PatientChart } from '../appointments/consultation/patientchart/patientchart';
import { Overview } from './components/overview/overview';
import { GHOLabAppointmentDetails } from '../laboratory/patient-lab-order-details/lab-appointment-details';
import { GHOPatientLabOrderComponent } from '../patients/patient-lab-order-list/lab-order';
import { LabOrdersListSummary } from '../appointments/consultation/components/lab-order-summary/lab-order-summary';
import { InpatientNotesComponent } from './components/inpatient-notes/inpatient-notes';
import { ConsultationPrescriptionOrders } from '../appointments/consultation/consultation-prescription-orders';
import { PrescriptionOrder } from '../pharmacy/order-prescription/prescription/prescription';
import { ShareComponent } from '../../core/controls/share/share';
import { PharmacyOrderSummary } from '../appointments/consultation/components/pharmacy-order-summary/pharmacy-order-summary';
import { MessageComponent } from '../message/message';
import { PatientInfoVerical } from '../patients/patient-info-vertical/patient-info-vertical';
import { ScribeFrame } from '../appointments/consultation/scribe-frame';
import { GHOService } from '../../services/ghosrvs';
import { RadiologyBooking } from '../radiology/radiology-booking/radiology-booking';
import { RadiologyOrderSummary } from '../appointments/consultation/components/radiology-order-summary/radiology-order-summary';
import { ConsultationRadiologyOrders } from '../appointments/doctor-consultation/consultation-radiology-order';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel, GhoTabContent } from '../../core/controls/ui/tabs';


@Component({
    standalone: true,
    selector: 'patients',
    imports: [GhoIcon, GhoTabs, GhoTab, GhoTabLabel, GhoTabContent, CommonModule, GHODataTable, IPSchedule, ConsultationLabOrders, ConsultationPrescriptionOrders, LabOrder, PatientChart, GHODataWindow, Overview, GHOLabAppointmentDetails, GHOPatientLabOrderComponent, LabOrdersListSummary, InpatientNotesComponent, PrescriptionOrder, PharmacyOrderSummary, ShareComponent, MessageComponent, PatientInfoVerical, ScribeFrame, ConsultationRadiologyOrders, RadiologyBooking, RadiologyOrderSummary],
    templateUrl: `in-patients.html`,
    styleUrls: ['./in-patients.css'],
})

export class InPatients implements OnInit {

    readonly admissionID = model<string>('0');
    srv = inject(GHOService);
    patientPrintData: any = null;
    isEdit: boolean = false;
    edittitle: string = '';
    userRole: string = (sessionStorage.getItem('rol') ?? '')
        .replace(/["'\s]/g, '')
        .toUpperCase();
    editoj = viewChild<GHODataWindow>('editoj');
    patientid: string = '0';
    idx: number = 0;
    labOrderHandle: number = 0;
    prescriptionOrderHandle: number = 0;
    labOrderID: string = '0';
    islaborder: boolean = false;
    isLabOrderPrint: boolean = false;
    isShareLabOrder: boolean = false;
    vitalshandle: number = 0;
    isLabAppointment: boolean = false;
    isPharmacyOrderPrint: boolean = false;
    isSharePrescriptionOrder: boolean = false;
    prescriptionOrderID: string = '0';
    isprescription: boolean = false;
    isMessage: boolean = false;
    messagePatientID = 0;
    messagePatientName: string = '';
    scribeUrl: string = '';
    radiologyOrderHandle: number = 0;
    radiologyOrderID: string = '0';
    isRadiologyOrder: boolean = false;
    isRadiologyOrderPrint: boolean = false;
    isShareRadiologyOrder: boolean = false;

    private cdr = inject(ChangeDetectorRef);
    schedule = viewChild(IPSchedule);

    openedit(t: string, ti: string, k: any): void {
        this.editoj()?.retrievedata(t, ti, k.toString(), this.patientid);
        this.isEdit = true;
        this.edittitle = ti;
    }

    openPatientMessage(data: { patientID: number; patientName: string }): void {
        this.messagePatientID = data.patientID;
        this.messagePatientName = data.patientName;
        this.isMessage = true;
    }

    patientlistclicked(patientID: string): void {
        this.patientid = patientID;
        this.scribeUrl = this.patientid ? this.patientid.trim() + "-~-~-" + this.srv.getsession('t') : '';
        this.admissionID.set(this.schedule()?.getAdmissionID(patientID) ?? '0');
        this.idx = 1;
        this.cdr.detectChanges();
    }

    ngOnInit(): void {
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

    onLabOrderSaveSuccess() {
        this.labOrderHandle = Math.random();
        this.cdr.detectChanges();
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
    closePrescriptionSheet() {
        this.isprescription = false;
        this.prescriptionOrderHandle++;
        this.cdr.detectChanges();
    }

    onPrescriptionSaveSuccess(): void {
        this.cdr.detectChanges();
    }

    onSaveSuccess(d: any) {
        this.isEdit = false;

        switch (d[1]) {
            case 'patient':
                this.patientlistclicked(this.patientid);
                break;
            case 'patvitals':
                this.vitalshandle = Math.random();
                break;
            default:
                break;
        }
    }

    openLabAppointment(t: string, ti: string, k: any): void {
        this.labOrderID = k.toString();
        this.edittitle = ti;
        this.isLabAppointment = true;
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

}
