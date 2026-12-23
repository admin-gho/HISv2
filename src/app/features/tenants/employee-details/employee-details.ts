import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { tone } from '../shared/gho-ui';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  selector: 'app-employee-details',
  standalone: true,
  imports: [FormsModule, GhoIcon, FileUpload],
  templateUrl: './employee-details.html',
  styleUrls: ['../shared/gho-ui.css', './employee-details.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeDetails {
  private srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);

  @Input() employeeId: string | null = null;
  @Input() tenantId: string = '0';
  @Input() employeeData: any = null;
  @Input() showAddButton: boolean = true;
  @Input() showCameraIcon: boolean = true;
  @Input() showKeyButton: boolean = true;
  @Input() documentTypeId: string = '57';
  @Input() signatureDocumentTypeId: string = '58';
  @Input() isMulti: boolean = false;

  @Output() addRequested = new EventEmitter<void>();
  @Output() editRequested = new EventEmitter<string>();
  @Output() uploadCompleted = new EventEmitter<boolean>();

  showChangePassword = false;
  showNew = false;
  showConfirm = false;
  saving = false;
  readonly minLength = 6;
  password = { new: '', confirm: '' };
  tv: tags[] = [];

  get employee(): any { return this.employeeData ?? {}; }
  get name(): string { const e = this.employee; return e['Name'] || e.name || e['Full Name'] || ''; }
  get role(): string { const e = this.employee; return e['desig'] || e['Designation ID'] || e['Designation'] || e.title || ''; }
  get dept(): string { const e = this.employee; return e['dept'] || e.department || e.Department || ''; }
  get email(): string { const e = this.employee; return e['Email'] || e.email || ''; }
  get phone(): string { const e = this.employee; return e['Phone'] || e.phone || e['Mobile'] || ''; }
  get status(): string { const e = this.employee; return e['Status'] || e.status || ''; }
  get statusTone() { return tone(this.status); }
  get isDoctor(): boolean { return String(this.employee['Designation ID'] || this.employee['desig'] || '').toLowerCase().includes('doctor'); }
  get profileImageUrl(): string | null {
    return this.employee['Image Url'] || this.employee['photo'] || this.employee['avatar'] || this.employee['iurl'] || null;
  }
  get signatureUrl(): string | null {
    return this.employee['Signature'] || this.employee['signatureUrl'] || this.employee['SignatureURL'] || this.employee['surl'] || null;
  }
  get signatureFileName(): string {
    return this.signatureUrl ? (this.signatureUrl.split('/').pop()?.split('?')[0] || 'Doctor Signature') : 'Doctor Signature';
  }

  // password checks shown live under the fields
  get tooShort(): boolean { return !!this.password.new && this.password.new.length < this.minLength; }
  get mismatch(): boolean { return !!this.password.confirm && this.password.new !== this.password.confirm; }
  get canSave(): boolean { return !!this.password.new && !this.tooShort && this.password.new === this.password.confirm && !this.saving; }

  onAdd(): void { this.addRequested.emit(); }
  onEdit(): void { if (this.employeeId) this.editRequested.emit(this.employeeId); }
  onUploadCompleted(success: boolean): void { this.uploadCompleted.emit(success); }
  onSignatureUploaded(success: boolean): void { if (success) this.uploadCompleted.emit(true); }

  openPassword(): void {
    this.password = { new: '', confirm: '' };
    this.showNew = this.showConfirm = false;
    this.showChangePassword = true;
  }
  closePassword(): void { this.showChangePassword = false; this.password = { new: '', confirm: '' }; }

  changePassword(): void {
    if (!this.password.new || !this.password.confirm) { this.srv.openDialog('Password', 'w', 'Please enter and confirm password'); return; }
    if (this.password.new !== this.password.confirm) { this.srv.openDialog('Password', 'w', 'Passwords do not match'); return; }
    if (this.password.new.length < this.minLength) { this.srv.openDialog('Password', 'w', `Password must be at least ${this.minLength} characters`); return; }
    if (!this.employeeId) { this.srv.openDialog('Password', 'w', 'Employee ID missing'); return; }

    this.tv = [
      { T: 'dk1', V: this.employeeId },
      { T: 'c1', V: this.password.new },
      { T: 'c10', V: '11' },
    ];
    this.saving = true;
    this.srv.getdata('dwops', this.tv).subscribe({
      next: (r) => {
        this.saving = false;
        if (r.Status === 1) {
          this.srv.openDialog('Password', 's', 'Password changed successfully');
          this.closePassword();
        } else {
          this.srv.openDialog('Password', 'w', r.Info || 'Password change failed');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.saving = false;
        this.srv.openDialog('Password', 'e', 'Error changing password');
        this.cdr.markForCheck();
      },
    });
  }
}
