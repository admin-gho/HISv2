import { ChangeDetectorRef, Component, computed, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { ghoresult, tags } from '../../../model/ghomodel';
import { ActivatedRoute, Router } from '@angular/router';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { CommonModule } from '@angular/common';
import { GHODataTable } from "../../../core/controls/table/table";
import { EmployeeSideTabs } from "../employee-side-tabs/employee-side-tabs";
import { EmployeeDetails } from "../employee-details/employee-details";
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

@Component({
  standalone: true,
  selector: 'doctors',
  imports: [
    GhoIcon, GhoTabs, GhoTab, GhoTabLabel, CommonModule, GHODataWindow, GHODataTable, EmployeeDetails,
    EmployeeSideTabs
  ],
  templateUrl: `doctor.html`,
  styleUrl: '../../schedule.css'
})
export class Doctors implements OnInit {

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
  filtersummarycolumns: string[] = ['Gender'];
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
    return true;
  }

  onEmployeeSelected(k: any): void {
    const key = (k == null || k === 'xx') ? null : k.toString();
    this.employeeId = key;

    if (this.employeeId) {
      this.utl.view(this.employeeId, 'doctor').subscribe({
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
    const title = key === 'xx' ? 'Add Doctor' : 'Edit Doctor';

    this.activeEditTag = 'doctor';
    this.currentAdKey = null;

    this.leaveedit()?.retrievedata('doctor', title, key, this.tenantId);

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