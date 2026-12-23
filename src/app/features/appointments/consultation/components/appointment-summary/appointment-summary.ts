import {
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';
import { ghoresult, tags } from '../../../../../model/ghomodel';
import { catchError } from 'rxjs';
import { marked } from 'marked';
import { HospitalHeader } from '../../../../../core/controls/hospital-header/hospital-header';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

interface AppointmentInfo {
  AppointmentDate: string;
  Doctor: string;
  ID: number;
  PPhone: string;
  Patient: string;
  Specialty: string;
  Title: string;
  sig: string;
  Age: string;
  Gender: string;
}

interface PrescriptionRow {
  medicine: string;
  quantity: number;
  duration?: string;
  dosage?: string;
  medicineRoute?: string;
}

interface LabRow {
  testName: string;
  notes: string;
}

interface AppointmentSummaryData {
  PresentComplaints: string | null;
  PhysicalExaminations: string | null;
  Diagnosis: string | null;
  TreatmentSummary: string | null;
  AIDiagnosis: string | null;
  FollowUpInfo: string | null;
  TreatmentPlan: string | null;
  AppointmentInfo: AppointmentInfo | null;
}

@Component({
  selector: 'appointment-summary',
  standalone: true,
  imports: [CommonModule, GhoIcon, HospitalHeader],
  templateUrl: './appointment-summary.html',
  styleUrl: './appointment-summary.css'
})
export class AppointmentSummary implements OnInit {

  readonly appointmentID = input<any>();

  constructor(private cdr: ChangeDetectorRef) { }
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  summary: AppointmentSummaryData = {
    PresentComplaints: null,
    PhysicalExaminations: null,
    Diagnosis: null,
    TreatmentSummary: null,
    AIDiagnosis: null,
    FollowUpInfo: null,
    TreatmentPlan: null,
    AppointmentInfo: null
  };

  prescriptionList: PrescriptionRow[] = [];
  labList: LabRow[] = [];
  isPdfLoading: boolean = false;
  ngOnInit(): void {
    this.getAppointmentSummary();
  }


  formatAiDiagnosis(content: string | null): string {
    if (!content) {
      return '';
    }
    const normalized = content
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return marked.parse(normalized, {
      async: false,
      breaks: true
    }) as string;
  }


  getAppointmentSummary(): void {
    this.tv = [];
    this.tv.push({T: 'dk1', V: this.appointmentID()});
    this.tv.push({T: 'c10', V: '17' });
    this.srv
      .getdata('care', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Appointment Summary',
            'e',
            err?.message ?? 'Please try again.'
          );
          throw err;
        })
      )
      .subscribe((r) => {
        if (r.Status === 1) {
          this.prescriptionList = [];
          this.labList = [];
          try {
            const prescriptionData = r.Data[8]?.[0]?.prescriptions;
            if (prescriptionData) {
              const prescriptions: any[] =
                JSON.parse(prescriptionData);
              for (const prescription of prescriptions) {
                if (
                  prescription.d &&
                  prescription.d.length > 0
                ) {
                  for (const medicine of prescription.d) {
                    this.prescriptionList.push({
                      medicine: medicine.n,
                      quantity: medicine.quantity,
                      duration: medicine.duration,
                      dosage: medicine.dosage,
                      medicineRoute: medicine.medicineRoute
                    });

                  }
                }
              }
            }
          } catch (error) {
            console.error(
              'Error parsing prescriptions:',
              error
            );
          }
          try {
            const labData = r.Data[9]?.[0]?.labs;
            if (labData) {
              const labs: any[] =
                JSON.parse(labData);
              for (const lab of labs) {
                if (
                  lab.tests &&
                  lab.tests.length > 0
                ) {
                  for (const test of lab.tests) {
                    this.labList.push({
                      testName: test.testName,
                      notes: lab.ProviderNotes || ''
                    });
                  }
                }
              }
            }
          } catch (error) {
            console.error(
              'Error parsing lab orders:',
              error
            );
          }
          this.summary = {
            PresentComplaints:r.Data[0]?.[0]?.PresentComplaints ?? null,
            PhysicalExaminations: r.Data[1]?.[0]?.PhysicalExaminations ?? null,
            Diagnosis: r.Data[2]?.[0]?.Diagnosis ?? null,
            TreatmentSummary:r.Data[3]?.[0]?.TreatmentSummary ?? null,
            AIDiagnosis: r.Data[4]?.[0]?.AIDiagnosis ?? null,
            FollowUpInfo:r.Data[5]?.[0]?.FollowUpInfo ?? null,
            TreatmentPlan: r.Data[6]?.[0]?.TreatmentPlan ?? null,
            AppointmentInfo: r.Data[7]?.[0] ?? null
          };
          this.cdr.markForCheck();
        } else {
          this.srv.openDialog(
            'Appointment Summary',
            'w',
            r.Info
          );
        }
      });
  }


  async downloadPdf(): Promise<void> {
    if (this.isPdfLoading) {
      return;
    }
    this.isPdfLoading = true;
    this.cdr.detectChanges();
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
    try {
      const element =
        document.querySelector(
          '.consultation-summary'
        ) as HTMLElement;
      if (!element) {
        console.error(
          'Appointment summary not found'
        );
        return;
      }

      const canvas = await html2canvas(element, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff'
        });
      const imageData =
        canvas.toDataURL('image/png');
      const pdf =
        new jsPDF(
          'p',
          'mm',
          'a4'
        );
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imageWidth = pageWidth;
      const imageHeight =
        (canvas.height * imageWidth) /
        canvas.width;
      let heightLeft =
        imageHeight;
      let position = 0;
      pdf.addImage(
        imageData,
        'PNG',
        0,
        position,
        imageWidth,
        imageHeight
      );
      heightLeft -= pageHeight;
      while (heightLeft > 0) {
        position =
        heightLeft - imageHeight;
        pdf.addPage();
        pdf.addImage(
          imageData,
          'PNG',
          0,
          position,
          imageWidth,
          imageHeight
        );
        heightLeft -= pageHeight;
      }
      pdf.save( 'appointment-summary.pdf');
    } catch (error) {
      console.error(
        'Appointment summary PDF generation failed:',
        error
      );
    } finally {
      this.isPdfLoading = false;
      this.cdr.detectChanges();
    }
  }


  printSummary(): void {
    const summary = document.querySelector(
      '.azure-blade-xl.open .consultation-summary'
    ) as HTMLElement | null;
    const printRoot = document.getElementById('print-root');
    if (!summary || !printRoot) {
      console.error('Appointment summary or print root not found');
      return;
    }
    printRoot.replaceChildren();
    const clone = summary.cloneNode(true) as HTMLElement;
    printRoot.appendChild(clone);
    window.print();
  }

}