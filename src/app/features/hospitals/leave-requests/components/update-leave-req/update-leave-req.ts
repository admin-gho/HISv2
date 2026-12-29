
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  Output,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    FormControl,
    FormGroup,
    ReactiveFormsModule,
} from '@angular/forms';

import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';
import { ghoresult, tags } from '../../../../../model/ghomodel';
import { catchError } from 'rxjs';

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

@Component({
    selector: 'app-update-leave-request',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule],
    templateUrl: './update-leave-req.html',
    styleUrl: './update-leave-req.css',
})
export class UpdateLeaveReq implements OnChanges {

    readonly leaveRequest = input<LeaveRequest | null>(null);
    @Output() updateSuccess = new EventEmitter<void>();
    private srv = inject(GHOService);
    private utl = inject(GHOUtitity);
    private cdr = inject(ChangeDetectorRef);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    leaveForm = new FormGroup({
        status: new FormControl<number>(1),
        approvalRemarks: new FormControl<string>(''),
    });

    ngOnChanges(changes: SimpleChanges): void {
        const leaveRequest = this.leaveRequest();
        if (changes['leaveRequest'] && leaveRequest) {
            this.leaveForm.patchValue({
                status: leaveRequest.Status ?? 0,
                approvalRemarks: leaveRequest.ApprovalRemarks ?? '',
            });
        }
    }

    updateLeaveRequest(): void {
        const leaveRequest = this.leaveRequest();
        if (!leaveRequest) {
            return;
        }
        const formValue = this.leaveForm.getRawValue();
        const leaveRequestId = leaveRequest.ID;
        const status = formValue.status ?? 1;
        const approvalRemarks = formValue.approvalRemarks ?? '';
        this.tv = [];
        this.tv.push({
            T: 'dk1',
            V: leaveRequestId.toString(),
        });
        this.tv.push({
            T: 'c1',
            V: status.toString(),
        });
        this.tv.push({
            T: 'c2',
            V: approvalRemarks,
        });
        this.tv.push({
            T: 'c10',
            V: '2',
        });

        this.srv
            .getdata('appadmin', this.tv)
            .pipe(
                catchError((err) => {
                    console.error('Update Leave Request API Error:', err);
                    this.srv.openDialog(
                        'Leave Request',
                        'e',
                        'Something went wrong while updating the leave request.'
                    );

                    throw err;
                }),
            )
            .subscribe((r) => {
                this.res = r;
                if (r.Status === 1) {
                    this.srv.openDialog(
                        'Leave Request',
                        's',
                        r.Info || 'Leave request updated successfully.'
                    );
                    this.updateSuccess.emit();
                    this.cdr.detectChanges();
                } else {
                    this.srv.openDialog(
                        'Leave Request',
                        'w',
                        r.Info || 'Unable to update leave request.'
                    );
                }
            });
    }

}
