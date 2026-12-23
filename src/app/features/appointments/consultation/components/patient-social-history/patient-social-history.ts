import {
  Component,
  EventEmitter,
  Output,
  inject,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHODataWindow } from '../../../../../core/controls/datawindow/datawindow';
@Component({
  selector: 'patient-social-history',
  standalone: true,
  imports: [
    CommonModule,

    GHODataWindow
  ],
  templateUrl: './patient-social-history.html',
})
export class PatientSocialHistory {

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