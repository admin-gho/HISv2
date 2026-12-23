// import { Component } from '@angular/core';

// @Component({
//   selector: 'app-employees',
//   imports: [],
//   templateUrl: './employees.html',
// })
// export class Employees {}
import { ChangeDetectorRef, Component, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHODataTable } from '../../../core/controls/table/table';
import { WorkSchedulesComponent } from '../work-schedules/work-schedules';
import { EmployeeDetails } from '../employee-details/employee-details';
import { EmployeeSideTabs } from '../employee-side-tabs/employee-side-tabs';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { LeaveRequests } from '../leave-requests/leave-requests';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'app-employees',
  imports: [
    GhoIcon, GhoTabs, GhoTab, GhoTabLabel, CommonModule, GHODataWindow, GHODataTable, EmployeeDetails,
    EmployeeSideTabs, LeaveRequests
  ],
  templateUrl: `./employees.html`,
  styleUrl: '../../schedule.css'
})
export class Employees implements OnInit {
  private router = inject(Router);
  constructor(
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
  ) { }

  idx: number = 0;
  sideTabIndex: number = 0;

  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });
  tenantId: string = '2';
  editkey: string = '0';
  edittag: string = '';
  allergykey: string = '0';
  inskey: string = '0';
  visitkey: string = '0';
  isEdit: boolean = false;
  edittitle: string = '';
  edikey: string = '';
  employeeId: string | null = null;
  isLeave: boolean = false;
  selectedEmployeeName = '';
  editds: [] = [];
  dsten: any = {};
  dsemp: any = {};

  activeEditTag: string = '';
  currentAdKey: string | null = null;

  editoj = viewChild<GHODataWindow>('editoj');
  leaveedit = viewChild<GHODataWindow>('leaveedit');
  scheduleedit = viewChild<GHODataWindow>('scheduleedit');
  sideTabs = viewChild<GhoTabs>('sideTabs');

  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  inshandle: number = 0;
  medhandle: number = 0;
  employeehandle: number = 0;
  educationhandle: number = 0;
  advertisementhandle: number = 0;
  leavehandle: number = 0;
  adhandle: number = 0;
  experiencehandle: number = 0;
  schedulehandle: number = 0;
  shifthandle: number = 0;
  specialityhandle: number = 0;
  

  summary = signal<any[]>([]);
  filter = signal<any[]>([]);
  filtersummarycolumns: string[] = [];
  filtertext = signal<string>('');

  setfilter(t: string, v: string) {
    this.filtertext.set(v);
  }
  ngOnInit() {
    this.route.paramMap.subscribe(async (params) => {
      const p = params.get('id');
      if (p != undefined && p != null && p != '') {
      }
    });

    this.isEdit = false;
  }

  onListTabChanged(index: number) {
    if (index !== 0) {
      this.employeeId = null;
    }
  }
  get isDoctor(): boolean {
    const designation = this.dsemp?.['Designation ID'] || this.dsemp?.['designation'] || '';
    return designation.toString().toLowerCase().includes('doctor');
  }

  onEmployeeSelected(k: any): void {
    const key = (k == null || k === 'xx') ? null : k.toString();
    this.employeeId = key;

    if (this.employeeId) {
      this.utl.view(this.employeeId, 'employees').subscribe({
        next: (r) => {
          this.dsemp = Array.isArray(r[0]) ? r[0][0] : (r[0] ?? {});
          this.cdr.detectChanges();
        },
        error: () => {
          this.dsemp = {};
          this.cdr.detectChanges();
        }
      });
    } else {
      this.dsemp = {};
    }

    this.idx = 1;
    this.leavehandle = Math.random();
    this.shifthandle = Math.random();
    this.cdr.detectChanges();
  }

  openEmployeeEdit(k: any): void {
    const key = (k == null || k === 'xx') ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add Employee' : 'Edit Employee';

    this.activeEditTag = 'employees';
    this.currentAdKey = null;

    this.leaveedit()?.retrievedata('employees', title, key, this.tenantId);

    this.edittitle = title;
    this.isLeave = true;
    this.cdr.detectChanges();
  }

  openAdEdit(k: any): void {
    const key = (k == null || k === 'xx') ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add Advertisement' : 'Edit Advertisement';

    this.activeEditTag = 'tenantad';
    this.currentAdKey = key !== 'xx' ? key : null;

    this.leaveedit()?.retrievedata('tenantad', title, key, this.tenantId);
    this.edittitle = title;
    this.isLeave = true;
    this.cdr.detectChanges();
  }

  openeditchild(t: string, ti: string, k: any): void {
    if (!this.employeeId) {
      return;
    }

    const key = (k == null || k === '') ? 'xx' : k.toString();

    if (t === 'empoutofoffice' || t === 'empxperience' || t === 'empducation' || t === 'empspecialty') {
      this.activeEditTag = t;
      this.currentAdKey = null;

      this.leaveedit()?.retrievedata(
        t,
        ti,
        key,
        this.employeeId
      );

      this.edittitle = ti;
      this.isLeave = true;
    }
  }

  onSaveSuccess(d: any) {
    this.isEdit = false;

    switch (d[1]) {
      case 'tenant':
        //this.tenantlistclicked(this.tenantId);
        this.isLeave = false;
        break;

      case 'employees':
        this.employeehandle = Math.random();
        if (this.employeeId) {
          this.onEmployeeSelected(this.employeeId);
        }
        this.isLeave = false;
        break;

      case 'tenantad':
        this.adhandle = Math.random();
        if (d && d[0]) {
          this.currentAdKey = d[0].toString();
        }
        this.cdr.detectChanges();
        break;

      case 'empoutofoffice':
        this.leavehandle = Math.random();
        this.isLeave = false;
        this.cdr.detectChanges();
        break;

      case 'empxperience':
        this.experiencehandle = Math.random();
        this.isLeave = false;
        this.cdr.detectChanges();
        break;

      case 'empspecialty':
        this.specialityhandle = Math.random();
        this.isLeave = false;
        this.cdr.detectChanges();
        break;

      case 'empducation':
        this.educationhandle = Math.random();
        this.isLeave = false;
        this.cdr.detectChanges();
        break;

      case 'shifts':
      case 'workhours':
        this.shifthandle = Math.random();
        this.isLeave = false;
        break;
    }
  }

  onAdFileUploadCompleted(success: boolean) {
    if (success) {
      this.adhandle = Math.random();
    }
  }

  closeBlade() {
    this.isLeave = false;
    this.activeEditTag = '';
    this.currentAdKey = null;
  }
}