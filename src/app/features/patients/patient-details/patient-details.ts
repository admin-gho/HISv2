import { CommonModule } from '@angular/common';
import {
  Component,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ChangeDetectorRef,
  inject,
  input
} from '@angular/core';


import { GHOUtitity } from '../../../services/utilities';
import { ApptBooking } from '../../appointments/appointmentbooking/booking';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'gho-patient-details',
  standalone: true,
  imports: [CommonModule, GhoIcon, ApptBooking, FileUpload],
  templateUrl: './patient-details.html',
  styleUrls: ['./patient-details.css'],
})
export class GHOPatientDetailsComponent implements OnChanges {
  private utl = inject(GHOUtitity);
  private cdr = inject(ChangeDetectorRef);

  readonly patientid = input<string>('');
  readonly showActions = input(true);

  @Output() edit = new EventEmitter<void>();
  @Output() add = new EventEmitter<void>();
  @Output() message = new EventEmitter<{ patientID: number; patientName: string }>();

  isbooking = false;
  patient: any = [];
  patientPreviewUrl: string | null = null;
  documentTypeId = '1';

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['patientid']) {
      if (this.patientid()) {
        this.loadPatient();
      } else {
        console.warn('Patient ID is empty. API not called.');
      }
    }
  }

  bookapt(): void {
    this.isbooking = true;
  }

  loadPatient(): void {
    this.utl.view(this.patientid(), 'patient').subscribe({
      next: (r: any) => {
        if (Array.isArray(r) && r?.[0]?.[0]) {
          this.patient = r[0][0];
        } else {
          console.warn('Expected response structure r[0][0] not found.');
          this.patient = {};
        }

        this.patientPreviewUrl = null;
        this.cdr.detectChanges();
      },

      error: (err: any) => {
        console.error('Patient API error:', err);

        this.patient = {};
        this.patientPreviewUrl = null;
        this.cdr.detectChanges();
      },
    });
  }

  get image(): string {
    if (this.patient?.Img) {
      return this.patient.Img;
    }

    return this.patient?.Gender === 'Male'
      ? 'male.png'
      : 'female.png';
  }


  onPatientPreviewChanged(url: string | null): void {
    this.patientPreviewUrl = url;
    this.cdr.detectChanges();
  }


  onPatientImageUploaded(success: boolean): void {
    if (success) {
      this.cdr.detectChanges();
    }
  }

  editClicked(): void {
    this.edit.emit();
  }

  addClicked(): void {
    this.add.emit();
  }

  messageClicked(): void {
    const patientID = Number(this.patient?.['Patient ID']);
    const patientName = this.patient?.Name || 'Patient';

    if (patientID) {
      this.message.emit({ patientID, patientName });
    }
  }
}