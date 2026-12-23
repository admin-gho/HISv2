import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Output,
  OnInit,
  viewChild
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';

import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { ExternalPharmacyOrderSummary } from '../print-external-pharmacy-orders/print-external-pharmacy-order';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';

@Component({
  selector: 'external-pharmacy-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, GHODataWindow, ExternalPharmacyOrderSummary],
  templateUrl: './external-pharmacy-order.html',
  styleUrl: './external-pharmacy-order.css'
})
export class ExternalPharmacyOrders implements OnInit {

  @Output() createPatient = new EventEmitter<void>();
  @Output() closeOrder = new EventEmitter<void>();

  private cdr = inject(ChangeDetectorRef);
  private utl = inject(GHOUtitity);
  private srv = inject(GHOService);

  editoj = viewChild<GHODataWindow>('editoj');

  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  isEdit = false;
  isPatientLoading = false;
  medicineLoading = false;

  selectedPatient: string | null = null;
  patientInfo: any = {};

  dwVisible = true;
  prescriptionOrderID: string = '0';
  isPrintPrescription = false;

  referralDetails = {
    DoctorName: '',
    PhoneNumber: '',
    ClinicName: ''
  };

  showPharmacyBooking = false;

  patientSearchText = '';
  patientSearchOpen = false;
  patientSearchLoading = false;

  patientSearchResults: any[] = [];
  patientSearchColumns: string[] = [];

  // Prescription data
  ds: any[] = [];
  dsitems: any[] = [];
  extvals: any[] = [];

  ordkey = '0';
  medicinekey = '0';
  entryhandle = 0;

  // Medicine selection UI
  selectedMedicineId: any = null;
  medicineSearch = '';

  readonly pageSizes = [15, 25, 50, 100];
  medicinePageSize = 25;
  medicinePage = 0;

  get filteredMedicines(): any[] {
    const q = this.medicineSearch.trim().toLowerCase();

    if (!q) return this.ds;

    return this.ds.filter((medicine: any) =>
      String(medicine?.Medicine || '').toLowerCase().includes(q)
    );
  }

  get medicinePageCount(): number {
    return Math.max(
      1,
      Math.ceil(this.filteredMedicines.length / this.medicinePageSize)
    );
  }

  get pagedMedicines(): any[] {
    const start = this.medicinePage * this.medicinePageSize;

    return this.filteredMedicines.slice(
      start,
      start + this.medicinePageSize
    );
  }

  ngOnInit(): void {
    this.getMedicines();
  }

  searchPatients(): void {
    const searchText = this.patientSearchText.trim();
    if (!searchText || this.patientSearchLoading) return;
    this.patientSearchOpen = true;
    this.patientSearchLoading = true;
    this.patientSearchResults = [];
    this.patientSearchColumns = [];
    const tv: tags[] = [
      { T: 'dk1', V: searchText },
      { T: 'c10', V: '100' }
    ];

    this.srv.getdata('dwops', tv).subscribe({
      next: (r) => {
        this.patientSearchLoading = false;
        if (r.Status == 1) {
          this.patientSearchResults = r.Data?.[0] || [];

          if (this.patientSearchResults.length > 0) {
            this.patientSearchColumns = Object.keys(
              this.patientSearchResults[0]
            );
            this.patientSearchColumns.splice(0, 1);
          }
        } else {
          this.patientSearchResults = [];
          this.srv.openDialog('Patient', 'w', r.Info);
        }

        this.cdr.detectChanges();
      },
      error: () => {
        this.patientSearchLoading = false;
        this.patientSearchResults = [];
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to search patients.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  selectPatient(patient: any): void {
    if (!patient?.ID) return;
    this.patientSearchText = '';
    this.patientSearchOpen = false;
    this.patientSearchResults = [];
    this.patientSearchColumns = [];
    this.onPatientChanged(patient.ID);
  }

  closePatientSearch(): void {
    this.patientSearchOpen = false;
    this.patientSearchResults = [];
    this.patientSearchColumns = [];
  }

  get canShowPharmacyBooking(): boolean {
    return !!(
      this.selectedPatient &&
      this.patientInfo?.ID &&
      !this.isPatientLoading &&
      this.referralDetails.DoctorName.trim() &&
      /^[0-9]{10}$/.test(this.referralDetails.PhoneNumber) &&
      this.referralDetails.ClinicName.trim()
    );
  }

  openAddPatient(): void {
    this.isEdit = true;

    setTimeout(() => {
      this.editoj()?.retrievedata(
        'patient',
        'Patient',
        'xx',
        '0'
      );
    });
  }

  closeEdit(): void {
    this.isEdit = false;
  }

  onPatientSaveSuccess(data: any): void {
    const newPatientId = data?.[0];
    if (!newPatientId) {
      console.error('Patient ID not found:', data);
      return;
    }
    this.closeEdit();
    this.onPatientChanged(newPatientId);
  }

  onPatientChanged(event: any): void {
    const patientId = Array.isArray(event)
      ? event[0]
      : event;
    this.resetPharmacyBooking();
    this.selectedPatient = patientId
      ? String(patientId)
      : null;
    if (this.selectedPatient) {
      this.resetReferralDetails();
      this.loadPatient();
    } else {
      this.patientInfo = {};
      this.isPatientLoading = false;
      this.resetReferralDetails();
    }
  }

  printPrescription(item: any): void {
    this.prescriptionOrderID = item['i'];
    this.isPrintPrescription = true;
  }

  loadPatient(): void {
    if (!this.selectedPatient) return;
    this.isPatientLoading = true;
    this.patientInfo = {};
    this.utl.view(this.selectedPatient, 'patient').subscribe({
      next: (r: any) => {
        if (Array.isArray(r) && r?.[0]?.[0]) {
          this.patientInfo = r[0][0];
        } else {
          this.patientInfo = {};
          console.warn('Patient details not found:', r);
        }
        this.isPatientLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Patient API error:', err);
        this.patientInfo = {};
        this.isPatientLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  clearPatient(): void {
    this.selectedPatient = null;
    this.patientInfo = {};
    this.isPatientLoading = false;
    this.patientSearchText = '';
    this.patientSearchOpen = false;
    this.patientSearchResults = [];
    this.patientSearchColumns = [];
    this.resetReferralDetails();
    this.resetPharmacyBooking();
  }

  resetReferralDetails(): void {
    this.referralDetails = {
      DoctorName: '',
      PhoneNumber: '',
      ClinicName: ''
    };
    this.patientSearchText = '';
    this.patientSearchOpen = false;
    this.patientSearchResults = [];
    this.patientSearchColumns = [];
  }

  openPharmacyBooking(): void {
    if (!this.canShowPharmacyBooking) return;
    this.showPharmacyBooking = true;
    this.ordkey = '0';
    this.medicinekey = '0';
    this.selectedMedicineId = null;
    this.medicineSearch = '';
    this.medicinePage = 0;

    this.getPrescriptionOrders();
  }

  resetPharmacyBooking(): void {
    this.showPharmacyBooking = false;
    this.ordkey = '0';
    this.medicinekey = '0';
    this.dsitems = [];
    this.extvals = [];
    this.selectedMedicineId = null;
    this.medicineSearch = '';
    this.medicinePage = 0;
  }

  backToReferral(): void {
    this.showPharmacyBooking = false;
  }

  getMedicines(): void {
    if (this.medicineLoading) return;
    this.medicineLoading = true;
    this.tv = [];
    this.tv.push({ T: 'c2', V: '1' });
    this.tv.push({ T: 'c10', V: '16' });
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data[0] || [];
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Medicine', 'w', r.Info);
        }
        this.medicineLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.medicineLoading = false;
        this.srv.openDialog(
          'Medicine',
          'e',
          'Unable to load medicines.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  getPrescriptionOrders(): void {
    if (
      !this.selectedPatient ||
      this.selectedPatient === '0' ||
      this.ordkey === '0'
    ) {
      this.dsitems = [];
      return;
    }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.selectedPatient });
    this.tv.push({ T: 'dk2', V: this.ordkey });
    this.tv.push({ T: 'c2', V: '4' });
    this.tv.push({ T: 'c10', V: '16' });
    this.tv.push({ T: 'c1', V: '3' });
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1) {
          const d = r.Data[0]?.[0];
          this.dsitems = d?.o ? JSON.parse(d.o) : [];

          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Medicine', 'w', r.Info);
        }
      },
      error: () => {
        this.srv.openDialog(
          'Medicine',
          'e',
          'Unable to refresh prescription orders.'
        );
      }
    });
  }

  createPrescriptionOrder(
    resolve: (result: boolean) => void
  ): void {
    if (this.ordkey !== '0') {
      resolve(true);
      return;
    }
    if (!this.selectedPatient || this.selectedPatient === '0') {
      this.srv.openDialog(
        'Prescription',
        'w',
        'Invalid patient or reference ID.'
      );
      resolve(false);
      return;
    }

    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.selectedPatient });
    this.tv.push({ T: 'c2', V: '2' });
    this.tv.push({ T: 'c10', V: '16' });
    this.tv.push({ T: 'c6', V: '2' });
    this.tv.push({
      T: 'c3',
      V: this.referralDetails.DoctorName
    });

    this.tv.push({
      T: 'c4',
      V: this.referralDetails.ClinicName
    });
    this.tv.push({
      T: 'c5',
      V: this.referralDetails.PhoneNumber
    });
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1 && r.Info) {
          this.ordkey = r.Info.toString();
          this.cdr.detectChanges();
          resolve(true);
        } else {
          this.srv.openDialog('Prescription', 'w', r.Info);
          resolve(false);
        }
      },
      error: () => {
        this.srv.openDialog(
          'Prescription',
          'e',
          'Unable to create prescription order.'
        );
        resolve(false);
      }
    });
  }

  presave(event: {
    data: any;
    resolve: (result: boolean) => void;
  }): void {
    this.createPrescriptionOrder(event.resolve);
  }

  postsave(v: string): void {
    this.extvals = [];
    this.medicinekey = '0';
    this.selectedMedicineId = null;
    this.dwVisible = false;
    this.cdr.detectChanges();
    setTimeout(() => {
      this.dwVisible = true;
      this.entryhandle = Math.random();
      this.getPrescriptionOrders();
      this.cdr.detectChanges();
    });
  }

  del(detailID: number, orderID: number): void {
    this.tv = [];

    this.tv.push({ T: 'dk1', V: detailID.toString() });
    this.tv.push({ T: 'dk2', V: orderID.toString() });
    this.tv.push({ T: 'c1', V: '3' });
    this.tv.push({ T: 'c2', V: '3' });
    this.tv.push({ T: 'c10', V: '16' });
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        if (r.Status == 1) {
          this.getPrescriptionOrders();
        } else {
          this.srv.openDialog('Medicine', 'w', r.Info);
        }
      },
      error: () => {
        this.srv.openDialog(
          'Medicine',
          'e',
          'Unable to delete medicine.'
        );
      }
    });
  }

  itemchanged(e: any): void {
    if (!e?.ID) return;
    this.selectedMedicineId = e['ID'];
    this.extvals = [
      { i: 'Medicine Name', t: e['Medicine'] },
      { i: 'ProductID', t: e['ID'] }
    ];
    this.medicinekey = '0';
    this.entryhandle = Math.random();
    this.cdr.detectChanges();
  }

  resetExternalPharmacyOrder(): void {
    this.selectedPatient = null;
    this.patientInfo = {};
    this.isPatientLoading = false;
    this.resetReferralDetails();
    this.showPharmacyBooking = false;
    this.dsitems = [];
    this.extvals = [];
    this.ordkey = '0';
    this.medicinekey = '0';
    this.entryhandle = 0;
    this.selectedMedicineId = null;
    this.medicineSearch = '';
    this.medicinePage = 0;
    this.isEdit = false;
    this.isPrintPrescription = false;
    this.prescriptionOrderID = '0';
    this.cdr.detectChanges();
  }

  completePrescriptionOrder(): void {
    if (!this.dsitems?.length) {
      return;
    }
    ghoToast('Pharmacy order added successfully.', 'success', 2500);
    this.resetExternalPharmacyOrder();
    this.closeOrder.emit();
  }

  onPatientSearchInput() {
    this.patientSearchOpen = false;
  }
}
