import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-checkin-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './checkin-panel.html',
  styleUrl: './checkin-panel.scss',
})
export class CheckinPanel {
  activeTab: 'check-in' | 'create-appointment' | 'visit-history' = 'check-in';

  checkIn = {
    checkInBy: 'Mary Smith',
    visitType: 'Follow Up',
    weight: '78.5',
    bloodPressure: '120/80',
    temperature: '98.6',
    notes: ''
  };

  appointment = {
    provider: '',
    department: '',
    date: '2024-05-21',
    time: '10:30 AM',
    visitType: '',
    reason: ''
  };

  onCompleteCheckIn() {}
}