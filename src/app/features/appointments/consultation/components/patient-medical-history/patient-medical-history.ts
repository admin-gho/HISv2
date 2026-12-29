import { Component, EventEmitter, Output, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../../../core/controls/datawindow/datawindow';

@Component({
  selector: 'patient-medical-history',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    GHODataWindow
  ],
  templateUrl: './patient-medical-history.html',
  styleUrl: './patient-medical-history.css'
})
export class PatientMedicalHistory {
  readonly patientId = input<any>();
  @Output() saveSuccess = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
  key: string = '0';

  onSaveSuccess() {
    this.saveSuccess.emit();
  }
  onCancel() {
    this.cancel.emit();
  }
}