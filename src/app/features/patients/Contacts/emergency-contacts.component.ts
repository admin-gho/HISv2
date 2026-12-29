import { Component, OnInit, input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EmergencyContact } from './emergency-contact.model';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';

@Component({
  selector: 'app-emergency-contacts',
  templateUrl: './emergency-contacts.component.html',
  styleUrls: ['./emergency-contacts.component.css'],
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
})
export class EmergencyContactsComponent implements OnInit {

  readonly employeeId = input<number>();

  contacts: EmergencyContact[] = [];

  isSaving = false;
  saveMessage = '';
  saveError = '';

  // Relationship options for the dropdown
  relationshipOptions: string[] = [
    'Spouse', 'Parent', 'Child', 'Sibling', 'Friend', 'Relative', 'Other'
  ];

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadContacts();
  }

  // Load existing contacts (stored as a single JSON string column) from the API
  loadContacts(): void {
    /* this.http.get<{ emergencyContactsJson: string }>(
      `/api/employees/${this.employeeId}/emergency-contacts`
    ).subscribe({
      next: (res) => {
        try {
          this.contacts = res?.emergencyContactsJson
            ? JSON.parse(res.emergencyContactsJson)
            : [];
        } catch {
          this.contacts = [];
        }
        if (this.contacts.length === 0) {
          this.addContact();
        }
      },
      error: () => {
        // No existing record yet; start with one blank row
        this.addContact();
      }
    }); */
  }

  addContact(): void {
    this.contacts.push({ fullName: '', phone: '', relationship: '' });
  }

  removeContact(index: number): void {
    this.contacts.splice(index, 1);
    if (this.contacts.length === 0) {
      this.addContact();
    }
  }

  isFormValid(): boolean {
    return this.contacts.every(c =>
      c.fullName.trim().length > 0 &&
      c.phone.trim().length > 0 &&
      c.relationship.trim().length > 0
    );
  }

  save(): void {
    this.saveMessage = '';
    this.saveError = '';

    if (!this.isFormValid()) {
      this.saveError = 'Please complete full name, phone, and relationship for every contact before saving.';
      return;
    }

    this.isSaving = true;

    // Serialize the whole array into one JSON string, saved to a single DB field
    const payload = {
      employeeId: this.employeeId(),
      emergencyContactsJson: JSON.stringify(this.contacts)
    };

    this.http.post(`/api/employees/${this.employeeId()}/emergency-contacts`, payload)
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.saveMessage = 'Emergency contacts saved.';
        },
        error: () => {
          this.isSaving = false;
          this.saveError = 'Something went wrong while saving. Please try again.';
        }
      });
  }
}
