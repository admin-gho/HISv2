import { Component, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';
 // Import MatFormFieldModule
import { PatientData } from '../patient-information/patient-information';
import { ApptBooking } from '../../appointments/appointmentbooking/booking';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface AppointmentData {
  dateTime: string;
  providerName: string;
  providerSpecialty: string;
  department: string;
  visitType: string;
  reasonForVisit: string;
  notes: string;
  isVerified: boolean;
}

@Component({
  selector: 'app-appointment-details',
  standalone: true,
  imports: [CommonModule, GhoIcon, ApptBooking],
  templateUrl: './appointment-details.html',
  styleUrl: './appointment-details.scss',
})
export class AppointmentDetails {
  readonly appointment = input<any>(null);
  readonly patient = input<PatientData | null>(null);

  isbooking: boolean = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['appointment']) {
    }
    if (changes['patient']) {}
  }

  onReschedule(): void {
    this.isbooking = true;
  }

  onCancel(): void {
    // Handle cancel logic
  }
}