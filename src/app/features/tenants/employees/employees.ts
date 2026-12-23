import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal, viewChild } from '@angular/core';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOUtitity } from '../../../services/utilities';
import { EmployeeDetails } from '../employee-details/employee-details';
import { EmployeeSideTabs } from '../employee-side-tabs/employee-side-tabs';
import { LeaveRequests } from '../leave-requests/leave-requests';
import { StaffList } from '../shared/staff-list';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** Employees: directory (cards / table) → employee page (header + tabs); leave requests tab. */
@Component({
  standalone: true,
  selector: 'app-employees',
  imports: [GhoIcon, GHODataWindow, EmployeeDetails, EmployeeSideTabs, LeaveRequests, StaffList],
  templateUrl: './employees.html',
  styleUrls: ['../shared/gho-ui.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Employees {
  private cdr = inject(ChangeDetectorRef);
  private utl = inject(GHOUtitity);

  tenantId: string = '2';
  readonly tab = signal<'directory' | 'leave'>('directory');
  readonly employeeId = signal<string | null>(null);
  readonly dsemp = signal<any>({});
  readonly loadingEmp = signal(false);
  sideTabIndex = 0;

  // edit blade
  readonly isLeave = signal(false);
  readonly edittitle = signal('');
  activeEditTag = '';
  leaveedit = viewChild<GHODataWindow>('leaveedit');

  // reload handles (same idea as before)
  readonly employeehandle = signal(0);
  readonly leavehandle = signal(0);
  readonly shifthandle = signal(0);
  readonly experiencehandle = signal(0);
  readonly educationhandle = signal(0);
  readonly specialityhandle = signal(0);

  get isDoctor(): boolean {
    const d = this.dsemp()?.['Designation ID'] || this.dsemp()?.['designation'] || '';
    return d.toString().toLowerCase().includes('doctor');
  }

  onEmployeeSelected(k: any): void {
    const key = k == null || k === 'xx' ? null : k.toString();
    this.employeeId.set(key);
    this.dsemp.set({});
    if (key) this.loadEmployee(key);
    this.leavehandle.set(Math.random());
    this.shifthandle.set(Math.random());
  }

  private loadEmployee(key: string) {
    this.loadingEmp.set(true);
    this.utl.view(key, 'employees').subscribe({
      next: (r: any) => { if (key === this.employeeId()) this.dsemp.set(Array.isArray(r[0]) ? r[0][0] ?? {} : r[0] ?? {}); this.loadingEmp.set(false); },
      error: () => { this.dsemp.set({}); this.loadingEmp.set(false); },
    });
  }

  backToList() { this.employeeId.set(null); this.sideTabIndex = 0; }

  openEmployeeEdit(k: any): void {
    const key = k == null || k === 'xx' ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add employee' : 'Edit employee';
    this.activeEditTag = 'employees';
    this.leaveedit()?.retrievedata('employees', title, key, this.tenantId);
    this.edittitle.set(title);
    this.isLeave.set(true);
  }

  openeditchild(t: string, ti: string, k: any): void {
    const id = this.employeeId();
    if (!id) return;
    const key = k == null || k === '' ? 'xx' : k.toString();
    if (['empoutofoffice', 'empxperience', 'empducation', 'empspecialty'].includes(t)) {
      this.activeEditTag = t;
      this.leaveedit()?.retrievedata(t, ti, key, id);
      this.edittitle.set(ti);
      this.isLeave.set(true);
    }
  }

  onSaveSuccess(d: any) {
    switch (d?.[1]) {
      case 'employees':
        this.employeehandle.set(Math.random());
        if (this.employeeId()) this.loadEmployee(this.employeeId()!);
        break;
      case 'empoutofoffice': this.leavehandle.set(Math.random()); break;
      case 'empxperience': this.experiencehandle.set(Math.random()); break;
      case 'empspecialty': this.specialityhandle.set(Math.random()); break;
      case 'empducation': this.educationhandle.set(Math.random()); break;
      case 'shifts':
      case 'workhours': this.shifthandle.set(Math.random()); break;
    }
    this.isLeave.set(false);
    this.cdr.markForCheck();
  }

  onPhotoUploaded(ok: boolean) { if (ok) { this.employeehandle.set(Math.random()); if (this.employeeId()) this.loadEmployee(this.employeeId()!); } }

  closeBlade() { this.isLeave.set(false); this.activeEditTag = ''; }
}
