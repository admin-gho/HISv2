import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { UpdateLeaveReq } from './components/update-leave-req/update-leave-req';
import { LeaveHistory } from './components/leave-history/leave-history';
import { initials } from '../shared/gho-ui';
import { leaveDays, roleLabel } from './leave-shared';
import { GhoIcon } from '../../../core/controls/ui/icon';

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

/** Pending leave requests (approve / reject / review) and leave history. Same API: appadmin c10 1 / 2. */
@Component({
  standalone: true,
  selector: 'app-leave-requests',
  imports: [GhoIcon, UpdateLeaveReq, LeaveHistory],
  templateUrl: './leave-requests.html',
  styleUrls: ['../shared/gho-ui.css', './leave-requests.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaveRequests implements OnInit {
  private srv = inject(GHOService);

  readonly tab = signal<'pending' | 'history'>('pending');
  readonly pending = signal<LeaveRequest[]>([]);
  readonly loading = signal(false);
  readonly query = signal('');
  readonly busyId = signal<number | null>(null);

  readonly isUpdateLeaveReq = signal(false);
  readonly selectedLeaveRequest = signal<LeaveRequest | null>(null);
  readonly presetStatus = signal<number | null>(null);

  readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.pending().filter(r => !q || [r.EmployeeName, r.EmpRole, roleLabel(r.EmpRole), r.Reason].some(v => String(v ?? '').toLowerCase().includes(q)));
  });

  ngOnInit(): void { this.getPendingLeaveRequests(); }

  async getPendingLeaveRequests() {
    this.loading.set(true);
    try {
      const r: any = await firstValueFrom(this.srv.getdata('appadmin', [{ T: 'c10', V: '1' }] as tags[]));
      this.pending.set(Array.isArray(r?.Data?.[0]) ? r.Data[0] : []);
    } catch (err: any) {
      this.srv.openDialog('Leave Requests', 'e', err?.message ?? 'Failed to load leave requests.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Review panel (status preset for Reject so remarks can be added). */
  itemchanged(e: LeaveRequest, status: number | null = null): void {
    this.selectedLeaveRequest.set(e);
    this.presetStatus.set(status);
    this.isUpdateLeaveReq.set(true);
  }

  /** One-click approve (same update call, no remarks). */
  async approve(e: LeaveRequest) {
    if (this.busyId() !== null) return;
    this.busyId.set(e.ID);
    try {
      const tv: tags[] = [{ T: 'dk1', V: String(e.ID) }, { T: 'c1', V: '1' }, { T: 'c2', V: '' }, { T: 'c10', V: '2' }];
      const r: any = await firstValueFrom(this.srv.getdata('appadmin', tv));
      if (r.Status === 1) {
        this.srv.openDialog('Leave Request', 's', r.Info || `Leave approved for ${e.EmployeeName}.`);
        this.pending.update(l => l.filter(x => x.ID !== e.ID));
      } else {
        this.srv.openDialog('Leave Request', 'w', r.Info || 'Unable to update leave request.');
      }
    } catch {
      this.srv.openDialog('Leave Request', 'e', 'Something went wrong while updating the leave request.');
    } finally {
      this.busyId.set(null);
    }
  }

  closeUpdateLeaveRequest(): void {
    this.isUpdateLeaveReq.set(false);
    this.selectedLeaveRequest.set(null);
    this.getPendingLeaveRequests();
  }

  roleLabel = roleLabel;
  days = leaveDays;
  initials = initials;
}
