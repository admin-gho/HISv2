import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnChanges, SimpleChanges, input } from '@angular/core';
import { tags, ghoresult } from '../../../../model/ghomodel';
import { GHOService } from '../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../services/utilities';
import { catchError } from 'rxjs';
import { VitalsComponent } from '../components/recent-vitals/vitals';
import { AppointmentSummary } from '../components/appointment-summary/appointment-summary';
import { GHOLabAppointmentDetails } from '../../../laboratory/patient-lab-order-details/lab-appointment-details';
import { GHODataTable } from '../../../../core/controls/table/table';
import { InpatientDischargeSummary } from '../components/inpatient-discharge-summary/inpatient-discharge-summary';
import { GhoIcon } from '../../../../core/controls/ui/icon';



@Component({
  selector: 'patientchart',
  standalone: true,
  imports: [CommonModule, VitalsComponent, GhoIcon, AppointmentSummary, GHOLabAppointmentDetails, GHODataTable, InpatientDischargeSummary],
  templateUrl: './patientchart.html',
  styleUrl: './patientchart.css'
})
export class PatientChart implements OnChanges {
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  readonly patid = input<string>('0');
  patient:[]=[];
  vitals: []=[];
  allergies: [] = [];
  medications: [] = [];
  medicalRecords: [] = [];
  appointments: [] = [];
  admissionHistory: [] = [];
  labOrders: [] = [];
  isSummary: boolean = false;
  showlabresult: boolean = false;
  isAdmissionSummary: boolean = false;
  labid: string = "0"
  aptid: string = "0"
  constructor(private cdr: ChangeDetectorRef,) { }

  openDocument(url?: string): void {
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  listclicked(t: string, v: string) {
    
    switch (t) {
      case 'L':
        this.showlabresult = true;
        this.labid = v;
        this.cdr.detectChanges();
        break;
      case 'A':
        this.isSummary = true;
        this.aptid = v;
        this.cdr.detectChanges();
        break;
        case 'IP':
        this.isAdmissionSummary = true;
        this.aptid = v;
        this.cdr.detectChanges();
        break;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patid']) {
      if (changes['patid'].currentValue != undefined && changes['patid'].currentValue !== null) {
        if (changes['patid'].currentValue != changes['patid'].previousValue) {
          this.get()
        }
      }
    }
  }


  get() {
    this.vitals = [];
    this.allergies = [];
    this.medications = [];
    this.medicalRecords = [];
    this.appointments = [];
    this.labOrders = [];

    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.patid() });
    this.tv.push({ T: 'c10', V: '6' });
    this.srv
      .getdata('acct', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Lab Test', 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.patient=r.Data[0][0];
          this.vitals = r.Data[1][0];
          this.allergies = r.Data[2];
          this.medications = r.Data[3];
          this.medicalRecords = r.Data[4];
          this.appointments = r.Data[5];
          this.labOrders = r.Data[6];
          this.admissionHistory = r.Data[7];
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Lab Test', 'w', this.res.Info);
        }
      });
  }

}
