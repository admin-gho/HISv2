import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal, viewChild, input } from '@angular/core';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOUtitity } from '../../../services/utilities';
import { EmployeeDetails } from '../employee-details/employee-details';
import { EmployeeSideTabs } from '../employee-side-tabs/employee-side-tabs';
import { StaffList } from '../shared/staff-list';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GhoIcon } from '../../../core/controls/ui/icon';

/** Doctors of a tenant: directory (cards / table) → doctor page (header + tabs). */
@Component({
  standalone: true,
  selector: 'doctors',
  imports: [GhoIcon, GHODataWindow, EmployeeDetails, EmployeeSideTabs, StaffList],
  templateUrl: './doctor.html',
  styleUrls: ['../shared/gho-ui.css', './doctor.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Doctors {
  private cdr = inject(ChangeDetectorRef);
  private utl = inject(GHOUtitity);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly tenantId = input<string>('2');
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
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => {
      const id = p.get('doctorId');
      if (id) this.onEmployeeSelected(id);
    });
  }

  get isDoctor(): boolean { return true; }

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
    this.utl.view(key, 'doctor').subscribe({
      next: (r: any) => { if (key === this.employeeId()) this.dsemp.set(Array.isArray(r[0]) ? r[0][0] ?? {} : r[0] ?? {}); this.loadingEmp.set(false); },
      error: () => { this.dsemp.set({}); this.loadingEmp.set(false); },
    });
  }

  backToList() {
    this.employeeId.set(null);
    this.sideTabIndex = 0;
    this.router.navigate([], { relativeTo: this.route, queryParams: { doctorId: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  openEmployeeEdit(k: any): void {
    const key = k == null || k === 'xx' ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add doctor' : 'Edit doctor';
    this.activeEditTag = 'doctor';
    this.leaveedit()?.retrievedata('doctor', title, key, this.tenantId());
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
      case 'doctor':
      case 'doctors':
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
