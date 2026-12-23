import {
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
  viewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmployeeDetails } from '../tenants/employee-details/employee-details';
import { EmployeeSideTabs } from '../tenants/employee-side-tabs/employee-side-tabs';
import { GHODataWindow } from '../../core/controls/datawindow/datawindow';
import { GHOService } from '../../services/ghosrvs';
import { tags } from '../../model/ghomodel';
import { GhoIcon } from '../../core/controls/ui/icon';
import { GhoLoadError } from '../../core/controls/ui/load-error';

@Component({
  standalone: true,
  selector: 'app-profile',
  imports: [CommonModule, EmployeeDetails, EmployeeSideTabs, GHODataWindow, GhoIcon, GhoLoadError],
  templateUrl: './profile.html',
  styleUrls: ['../tenants/shared/gho-ui.css', './profile.scss'],
})
export class Profile implements OnInit {

  private cdr = inject(ChangeDetectorRef);
  public srv = inject(GHOService);

  tenantId: string = '0';
  dsemp: any = {};
  /** Why the profile could not be loaded; '' = it worked. */
  loadError = '';
  sideTabIndex: number = 0;

  isLeave: boolean = false;
  edittitle: string = '';

  leavehandle: number = 0;
  shifthandle: number = 0;
  experiencehandle: number = 0;
  educationhandle: number = 0;
  specialityhandle: number = 0;

  tv: tags[] = [];

  leaveedit = viewChild<GHODataWindow>('leaveedit');

  ngOnInit(): void {
    this.loadProfileData();
  }

  get isDoctor(): boolean {
    const designation =
      this.dsemp?.['Designation ID'] ||
      this.dsemp?.['designation'] ||
      this.dsemp?.['desig'] ||
      '';

    return designation.toString().toLowerCase().includes('doctor');
  }

  get employeeId(): string {
    return this.dsemp?.ID?.toString() || '';
  }

  loadProfileData(): void {
    this.loadError = '';

    this.tv = [
      { T: 'dk2', V: 'profile' },
      { T: 'c10', V: '11' }
    ];

    this.srv.getdata('dwops', this.tv).subscribe({

      next: (r) => {

        if (r?.Status === 1) {

          const data = r.Data ?? [];

          this.dsemp = Array.isArray(data[0])
            ? (data[0][0] ?? {})
            : (data[0] ?? {});

          // Refresh schedules after employee details arrive.
          this.shifthandle = Math.random();

        } else {

          this.dsemp = {};
          this.loadError = r?.Info || 'The server did not return your profile.';

        }

        this.cdr.detectChanges();

      },

      error: (err) => {

        console.error('Error loading profile data:', err);

        this.dsemp = {};
        this.loadError = 'Check the connection and try again.';

        this.srv.openDialog(
          'Profile',
          'e',
          'Error loading profile data'
        );

        this.cdr.detectChanges();

      }

    });

    this.leavehandle = Math.random();
    this.experiencehandle = Math.random();
    this.educationhandle = Math.random();
    this.specialityhandle = Math.random();

  }

  onUploadCompleted(success: boolean): void {
    if (success) {
      this.loadProfileData();
    }
  }

  openEmployeeEdit(k: any): void {

    const key =
      k == null || k === 'xx'
        ? 'xx'
        : k.toString();

    const title =
      key === 'xx'
        ? 'Add Employee'
        : 'Edit profile';

    this.leaveedit()?.retrievedata(
      'employees',
      title,
      key,
      this.tenantId
    );

    this.edittitle = title;
    this.isLeave = true;

    this.cdr.detectChanges();
  }

  openeditchild(t: string, ti: string, k: any): void {

    const employeeId = this.dsemp?.ID?.toString();

    if (!employeeId) {
      console.warn('Employee ID not available');
      return;
    }

    const key =
      k == null || k === ''
        ? 'xx'
        : k.toString();

    if (
      [
        'empoutofoffice',
        'empxperience',
        'empducation',
        'empspecialty'
      ].includes(t)
    ) {

      this.leaveedit()?.retrievedata(
        t,
        ti,
        key,
        employeeId
      );

      this.edittitle = ti;
      this.isLeave = true;

      this.cdr.detectChanges();
    }
  }

  onSaveSuccess(d: any): void {

    this.isLeave = false;

    switch (d[1]) {

      case 'employees':
        this.loadProfileData();
        break;

      case 'empoutofoffice':
        this.leavehandle = Math.random();
        break;

      case 'empxperience':
        this.experiencehandle = Math.random();
        break;

      case 'empspecialty':
        this.specialityhandle = Math.random();
        break;

      case 'empducation':
        this.educationhandle = Math.random();
        break;

      case 'shifts':
      case 'workhours':
        this.shifthandle = Math.random();
        break;
    }

    this.cdr.detectChanges();
  }
}