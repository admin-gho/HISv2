import { ChangeDetectorRef, Component, EventEmitter, inject, OnChanges, Output, SimpleChanges, viewChild, input, linkedSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { tags } from '../../../model/ghomodel';
import { catchError, throwError } from 'rxjs';
import { GHOService } from '../../../services/ghosrvs';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface PatientData {
  id: string;
  name: string;
  status: string;
  avatarUrl: string;
  mrn: string;
  dob: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  address: string;
  insurance: string;
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };
  isVerified: boolean;
}

@Component({
  selector: 'app-patient-information',
  standalone: true,
  imports: [CommonModule, FileUpload, GHODataWindow, GhoIcon],
  templateUrl: './patient-information.html',
  styleUrl: './patient-information.scss',
})
export class PatientInformation implements OnChanges {
  readonly appointmentId = input<number | null>(null);
  @Output() patientChange = new EventEmitter<PatientData>();
  patientId: string | number | null = null;
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  isEdit: boolean = false;
  edittitle: string = '';
  editoj = viewChild<GHODataWindow>('editoj');

  readonly patientInput = input<PatientData>({
    id: "pat-123",
    name: 'John Doe',
    status: 'Checked In',
    avatarUrl: 'https://images.pexels.com/photos/2182970/pexels-photo-2182970.jpeg',
    mrn: 'MRN-00012345',
    dob: '04/12/1985',
    age: 39,
    gender: 'Male',
    phone: '(281) 555-1234',
    email: 'john.doe@email.com',
    address: '123 Main St, Houston, TX 77002',
    insurance: 'Blue Cross Blue Shield - PPO',
    emergencyContact: {
        name: 'Jane Doe',
        relation: 'Wife',
        phone: '(281) 555-5678',
    },
    isVerified: true,
}, { alias: 'patient' });
  /** Starts from the input; this component can change it. */
  readonly patient = linkedSignal(() => this.patientInput());

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['appointmentId'] && this.appointmentId()) {
      this.loadPatientInfo();
    }
  }

  private loadPatientInfo(): void {
    const appointmentId = this.appointmentId();
    if (!appointmentId) return;

    const tv: tags[] = [
      { T: 'dk1', V: appointmentId.toString() },
      { T: 'c10', V: '15' }
    ];

    this.srv
      .getdata('dwops', tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog('Patient Information', 'e', err?.message ?? 'Failed to load patient information.');
          return throwError(() => err);
        })
      )
      .subscribe((r: any) => {
        if (r?.Data?.length && r.Data[0]?.length) {
          const p = r.Data[0][0];

          this.patientId = p.PatientID ?? p.ID;

          this.patient.set({
            id: p.ID,
            name: p.Patient,
            status: p.AppointmentStatus,
            avatarUrl: p.ImgUrl,
            mrn: '-',
            dob: p.PatientDOB?.trim(),
            age: Number(p.Age),
            gender: p.Gender,
            phone: p.PatientPhone,
            email: '-',
            address: p.Address1,
            insurance: p.InsuranceInfo,
            emergencyContact: {
              name: p.EmergencyInfo || 'N/A',
              relation: '',
              phone: ''
            },
            isVerified: true
          });
          this.patientChange.emit(this.patient());
          this.cdr.detectChanges();
        }
      });
  }

  onEdit(): void {
    const key = (this.patientId ?? this.patient()?.id ?? '0').toString();
    this.edittitle = 'Edit Patient Information';
    this.editoj()?.retrievedata('patient', this.edittitle, key, key);
    this.isEdit = true;
  }

  onSaveSuccess(d: any): void {
    this.isEdit = false;
    this.loadPatientInfo();
  }
}