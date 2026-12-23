import {
  ChangeDetectorRef,
  Component,
  inject,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { GHODataTable } from '../../../core/controls/table/table';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';

import { catchError, throwError } from 'rxjs';
import { UpdateLeaveReq } from './components/update-leave-req/update-leave-req';
import { LeaveHistory } from './components/leave-history/leave-history';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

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
  standalone: true,
  selector: 'app-leave-requests',
  imports: [CommonModule, GhoIcon, GHODataTable, UpdateLeaveReq, GhoTabs, GhoTab, GhoTabLabel, LeaveHistory],
  templateUrl: './leave-requests.html',
  styleUrl: './leave-requests.css',
})
export class LeaveRequests implements OnInit {
  private srv = inject(GHOService);
  private utl = inject(GHOUtitity);
  private cdr = inject(ChangeDetectorRef);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  pendingLeaveRequests: any = [];
  isUpdateLeaveReq = false;
  selectedLeaveRequest: LeaveRequest | null = null;
  idx: number = 0;
  ngOnInit(): void {
    this.getPendingLeaveRequests();
  }

  getPendingLeaveRequests(): void {
    this.tv = [];
    this.tv.push({
      T: 'c10',
      V: '1',
    });
    this.srv
      .getdata('appadmin', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(
            'Leave Requests',
            'e',
            err?.message ?? 'Failed to load leave requests.'
          );
          return throwError(() => err);
        })
      )
      .subscribe((r: ghoresult) => {
        if (
          r?.Data &&
          Array.isArray(r.Data) &&
          r.Data.length > 0 &&
          Array.isArray(r.Data[0])
        ) {
          this.pendingLeaveRequests =
            r.Data[0] as LeaveRequest[];
        } else {
          this.pendingLeaveRequests = [];
        }
        this.cdr.detectChanges();
      });
  }

  itemchanged(e: LeaveRequest): void {
    this.selectedLeaveRequest = e;
    this.isUpdateLeaveReq = true;
    this.cdr.detectChanges();
  }

  closeUpdateLeaveRequest(): void {
    this.isUpdateLeaveReq = false;
    this.selectedLeaveRequest = null;
    this.getPendingLeaveRequests();
  }

}
