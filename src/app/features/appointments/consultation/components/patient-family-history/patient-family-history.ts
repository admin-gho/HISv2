import { Component, EventEmitter, Output, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../../../core/controls/datawindow/datawindow';

@Component({
  selector: 'patient-family-history',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    GHODataWindow
  ],
  templateUrl: './patient-family-history.html',
  styleUrl: './patient-family-history.css'
})
export class PatientFamilyHistory {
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