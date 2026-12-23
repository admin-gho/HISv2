import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, inject, OnChanges, Output, SimpleChanges, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { catchError } from 'rxjs';
import { GHOService } from '../../../../../services/ghosrvs';
import { tags } from '../../../../../model/ghomodel';
import { initials } from '../../../shared/gho-ui';
import { leaveDays, roleLabel } from '../../leave-shared';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

export interface LeaveRequest {
  ID: number;
  EmployeeName: string;
  EmpRole: string;
  StartDate: string;
  EndDate?: string;
  Reason?: string;
  Status?: number;
  ApprovalRemarks?: string;
}

/** Review one leave request: Pending / Approve / Reject + remarks. Same API: appadmin c10 2. */
@Component({
  selector: 'app-update-leave-request',
  standalone: true,
  imports: [ReactiveFormsModule, GhoIcon],
  templateUrl: './update-leave-req.html',
  styleUrls: ['../../../shared/gho-ui.css', './update-leave-req.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateLeaveReq implements OnChanges {
  readonly leaveRequest = input<LeaveRequest | null>(null);
  /** Opens with this status chosen (e.g. 2 = Reject from the list). */
  readonly presetStatus = input<number | null>(null);
  @Output() updateSuccess = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  private srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  saving = false;

  readonly options = [
    { v: 1, label: 'Approve', icon: 'check_circle', tone: 'green' },
    { v: 2, label: 'Reject', icon: 'cancel', tone: 'red' },
    { v: 0, label: 'Keep pending', icon: 'schedule', tone: 'amber' },
  ];

  leaveForm = new FormGroup({
    status: new FormControl<number>(1),
    approvalRemarks: new FormControl<string>(''),
  });

  get status(): number { return this.leaveForm.controls.status.value ?? 1; }
  get needsRemarks(): boolean { return this.status === 2 && !(this.leaveForm.controls.approvalRemarks.value ?? '').trim(); }
  get days(): number | null { const leaveRequest = this.leaveRequest();
                              return leaveDays(leaveRequest?.StartDate, leaveRequest?.EndDate); }
  get role(): string { return roleLabel(this.leaveRequest()?.EmpRole); }
  initials = initials;

  ngOnChanges(changes: SimpleChanges): void {
    const leaveRequest = this.leaveRequest();
    if ((changes['leaveRequest'] || changes['presetStatus']) && leaveRequest) {
      this.leaveForm.patchValue({
        status: this.presetStatus() ?? (leaveRequest.Status || 1),
        approvalRemarks: leaveRequest.ApprovalRemarks ?? '',
      });
    }
  }

  setStatus(v: number) { this.leaveForm.controls.status.setValue(v); }

  updateLeaveRequest(): void {
    const leaveRequest = this.leaveRequest();
    if (!leaveRequest || this.saving) return;
    const f = this.leaveForm.getRawValue();
    this.tv = [
      { T: 'dk1', V: leaveRequest.ID.toString() },
      { T: 'c1', V: String(f.status ?? 1) },
      { T: 'c2', V: f.approvalRemarks ?? '' },
      { T: 'c10', V: '2' },
    ];
    this.saving = true;
    this.srv.getdata('appadmin', this.tv).pipe(
      catchError((err) => {
        this.saving = false;
        this.cdr.markForCheck();
        this.srv.openDialog('Leave Request', 'e', 'Something went wrong while updating the leave request.');
        throw err;
      }),
    ).subscribe((r) => {
      this.saving = false;
      if (r.Status === 1) {
        this.srv.openDialog('Leave Request', 's', r.Info || 'Leave request updated successfully.');
        this.updateSuccess.emit();
      } else {
        this.srv.openDialog('Leave Request', 'w', r.Info || 'Unable to update leave request.');
      }
      this.cdr.markForCheck();
    });
  }
}
