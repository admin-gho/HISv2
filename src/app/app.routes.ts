import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { ShellComponent } from './layout/layout';
import { environment } from '../environments/environment';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./core/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'admin', loadComponent: () => import('./admin/prxadmin').then((m) => m.PRXAdmin) },

      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component')
          .then((m) => m.DashboardComponent),
      },
      {
        path: 'doctordashboard',
        loadComponent: () => import('./features/doctor-dashboard/doctor-dashboard')
          .then((m) => m.DoctorDashboard),
      },
      {
        path: 'frontdesk',
        loadComponent: () => import('./features/schedular-dashboard/schedular-dashboard')
          .then((m) => m.SchedularDashboard),
      },
      {
        path: 'patients',
        loadComponent: () => import('./features/patients/patient').then((m) => m.Patients),
      },
      // {
      //   path: 'patient/:id',
      //   loadComponent: () => import('./features/patients/patient').then((m) => m.Patients),
      // },
      {
        path: 'inpatients',
        //loadComponent: () => import('./features/in-patients/in-patients').then((m) => m.InPatients),
        loadComponent: () => import('./features/encounter/inpatients/inpatients').then((m) => m.Inpatients),

      },
      {
        path: 'appointments',
        loadComponent: () =>
          // import('./features/appointments/appointments').then((m) => m.Appointments),
          import('./features/encounter/appointments/appointments').then((m) => m.Appointments),

      },
      {
        path: 'doctors',
        loadComponent: () => import('./features/tenants/doctors/doctor').then((m) => m.Doctors),
      },
      {
        path: 'employee',
        loadComponent: () => import('./features/tenants/employees/employees').then((m) => m.Employees),
      },
      {
        path: 'tenantadds',
        loadComponent: () => import('./features/tenants/advertisements/advertisements').then((m) => m.Advertisements),
      },
      {
        path: 'specialties',
        loadComponent: () => import('./features/specialty/specialty').then((m) => m.Specialty),
      },
      {
        path: 'laboratory',
        loadComponent: () => import('./features/laboratory/laboratory').then((m) => m.Laboratory),
      },
      {
        path: 'labview',
        loadComponent: () => import('./features/laboratory/laboratory-view/laboratory-view').then((m) => m.LaboratoryView),
      },

      {
        path: 'radiology',
        loadComponent: () => import('./features/radiology/radiology').then((m) => m.Radiology),
      },
      {
        path: 'pharmacy',
        loadComponent: () => import('./features/pharmacy/pharmacy').then((m) => m.Pharmacy),
      },
      {
        path: 'suppliers',
        loadComponent: () => import('./features/accounts/accounts').then((m) => m.Accounts),
      },


      {
        path: 'tenants',
        loadComponent: () => import('./features/tenants/tenants').then((m) => m.Tenants),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'front-desk',
        loadComponent: () => import('./features/front-desk/calendars/calanderview/calanerview').then((m) => m.CalanderView),
      },
      {
        path: 'homecare',
        loadComponent: () => import('./features/homecare/booking/booking').then((m) => m.HomecareBooking),
      },
      {
        path: 'billcode',
        loadComponent: () => import('./features/master/billing/billcode').then((m) => m.Billcode),
      },

      {
        path: 'testcatelog',
        loadComponent: () => import('./features/master/labtests/labtesttype').then((m) => m.LabTestType),
      },

      {
        path: 'lists',
        loadComponent: () => import('./features/master/lists/lists').then((m) => m.AppLists),
      },

      {
        path: 'navigator',
        loadComponent: () =>
          import('./core/navigator/navigator').then((m) => m.Navigator),
      },
      {
        path: 'locations',
        loadComponent: () =>
          import('./features/master/locations/locations').then((m) => m.Locations),
      },

      {
        path: 'beds',
        loadComponent: () =>
          import('./features/master/beds/beds').then((m) => m.Beds),
      },

      {
        path: 'product',
        loadComponent: () => import('./features/products/product').then((m) => m.Products),
      },
      {
        path: 'invoice',
        loadComponent: () => import('./features/accounts/invoice/invoice').then((m) => m.Invoices),
      },
      {
        path: 'ledger',
        loadComponent: () => import('./features/accounts/ledger/ledger').then((m) => m.Ledger),
      },
      {
        path: 'ledgergroup',
        loadComponent: () => import('./features/accounts/ledgergroups/ledgergroup').then((m) => m.LedgerGroup),
      },
      {
        path: 'ledgerbook',
        loadComponent: () => import('./features/accounts/ledgerbook/ledgerbook').then((m) => m.LedgerBook),
      },
      {
        path: 'voucherentry',
        loadComponent: () => import('./features/accounts/voucherentry/voucherentry').then((m) => m.Voucherentry),
      },
      {
        path: 'schedules',
        loadComponent: () => import('./features/schedule/timeslot/timeslots').then((m) => m.Timeslots),
      },

      {
        path: 'dicom',
        loadComponent: () => import('./features/dicom-viewer-container/dicom-viewer-container').then((m) => m.DicomViewerContainer),
      },

      {
        path: ':module',
        loadComponent: () =>
          import('./features/module-page.component').then((m) => m.ModulePageComponent),
      },

    ],
  },
  { path: '**', redirectTo: '' },
];
