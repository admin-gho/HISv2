import { Component, EventEmitter, Output, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../../../core/controls/datawindow/datawindow';

@Component({
  selector: 'patient-surgical-history',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    GHODataWindow
  ],
  templateUrl: './patient-surgical-history.html',
  styleUrl: './patient-surgical-history.css'
})
export class PatietSurgicalHistory {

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