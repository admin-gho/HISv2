import { Component, Output, EventEmitter, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../services/ghosrvs';
import { FormsModule } from '@angular/forms';
import { tags } from '../../../model/ghomodel';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'app-employee-details',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, FileUpload],
  templateUrl: './employee-details.html'
})
export class EmployeeDetails {
  private srv = inject(GHOService);

  readonly employeeId = input<string | null>(null);
  readonly tenantId = input<string>('0');
  readonly employeeData = input<any>(null);
  readonly showAddButton = input<boolean>(true);
  readonly showCameraIcon = input<boolean>(true);
  readonly showKeyButton = input<boolean>(true);
  readonly documentTypeId = input<string>('57');
  readonly signatureDocumentTypeId = input<string>('58');
  readonly isMulti = input<boolean>(false);

  @Output() addRequested = new EventEmitter<void>();
  @Output() editRequested = new EventEmitter<string>();
  @Output() uploadCompleted = new EventEmitter<boolean>();

  showChangePassword = false;
  tv: tags[] = [];

  password = {
    new: '',
    confirm: ''
  };

  get employee(): any {
    return this.employeeData() ?? {};

  }

  get profileImageUrl(): string | null {
    return this.employee['Image Url'] || this.employee['photo'] || this.employee['avatar'] || this.employee['iurl'] || null;
  }

  onSignatureUploaded(success: boolean): void {
    if (success) {

    }
  }

  onAdd(): void {
    this.addRequested.emit();
  }

  onEdit(): void {
    const employeeId = this.employeeId();
    if (employeeId) {
      this.editRequested.emit(employeeId);
    }
  }

  onUploadCompleted(success: boolean): void {
    this.uploadCompleted.emit(success);
  }

  changePassword(): void {
    if (!this.password.new || !this.password.confirm) {
      this.srv.openDialog('Password', 'w', 'Please enter and confirm password');
      return;
    }

    if (this.password.new !== this.password.confirm) {
      this.srv.openDialog('Password', 'w', 'Passwords do not match');
      return;
    }

    const employeeId = this.employeeId();
    if (!employeeId) {
      this.srv.openDialog('Password', 'w', 'Employee ID missing');
      return;
    }

    this.tv = [
      { T: 'dk1', V: employeeId },
      { T: 'c1', V: this.password.new },
      { T: 'c10', V: '11' }
    ];

    this.srv.getdata('dwops', this.tv).subscribe({
      next: (r) => {
        if (r.Status === 1) {
          this.srv.openDialog('Password', 's', 'Password changed successfully');
          this.password = { new: '', confirm: '' };
          this.showChangePassword = false;
        } else {
          this.srv.openDialog('Password', 'w', r.Info || 'Password change failed');
        }
      },
      error: (err) => {
        this.srv.openDialog('Password', 'e', 'Error changing password');
      }
    });
  }
  get signatureUrl(): string | null {
    return (
      this.employee['Signature'] ||
      this.employee['signatureUrl'] ||
      this.employee['SignatureURL'] ||
      this.employee['surl'] ||
      null
    );
  }

  get signatureFileName(): string {
    if (!this.signatureUrl) {
      return 'Doctor Signature';
    }

    return (
      this.signatureUrl
        .split('/')
        .pop()
        ?.split('?')[0] ||
      'Doctor Signature'
    );
  }
}