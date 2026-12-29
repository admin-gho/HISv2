import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../../core/controls/datawindow/datawindow';
import { GHOService } from '../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../services/utilities';
import { ghoresult, tags } from '../../../../model/ghomodel';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { ghoToast } from '../../../../core/controls/ui/toast';

@Component({
  selector: 'prescription-order',
  standalone: true,
  imports: [CommonModule, GhoIcon, ReactiveFormsModule, FormsModule, GHODataWindow],
  templateUrl: './prescription.html',
})
export class PrescriptionOrder implements OnChanges, OnInit {
  constructor(
    private cdr: ChangeDetectorRef
  ) { }

  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  readonly key = input<string>('0');
  readonly orderType = input<'appointment' | 'inpatient' | 'external'>('appointment');
  readonly doctorName = input<string>('');
  readonly doctorPhone = input<string>('');
  readonly handle = input<number>(0);
  readonly isEdit = input<boolean>(false);

  @Output() openedit = new EventEmitter<any>();
  @Output() saveSuccess = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  ds: any[] = [];
  dsitems: any[] = [];
  extvals: any[] = [];
  dwVisible = true;
  isnoteedit = false;
  edittitle = '';
  editdata = '';
  tag = 'prescriptiondetails';
  ordkey = '0';
  selectedMedicineId: any = null;
  medicineSearch = '';
  readonly pageSizes = [15, 25, 50, 100];
  medicinePageSize = 25;
  medicinePage = 0;
  entryhandle = 0;
  medicinekey = '0';
  private initialized = false;
  private creatingOrder = false;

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
    this.initialized = true;
    this.get();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.initialized) return;
    if (changes['key'] || changes['orderType']) {
      this.resetPrescriptionState();
      this.get();
      return;
    }
    if (changes['handle'] && !changes['handle'].firstChange) {
      this.startNewPrescription();
      this.getPrescriptionOrders();
    }
  }

  private getOrderTypeCode(): string {
    switch (this.orderType()) {
      case 'appointment':
        return '1';
      case 'inpatient':
        return '2';
      case 'external':
        return '3';
      default:
        return '1';
    }
  }

  get(): void {
    if (this.ds.length > 0) {
      this.getPrescriptionOrders();
      return;
    }

    this.tv = [
      { T: 'c2', V: '1' },
      { T: 'c10', V: '16' },
    ];
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds = r.Data?.[0] || [];
          this.getPrescriptionOrders();
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog('Medicine', 'w', r.Info);
        }
      },
      error: () => {
        this.srv.openDialog('Medicine', 'e', 'Unable to load medicines.');
      },
    });
  }

  getPrescriptionOrders(): void {
    const key = this.key();
    if (!key || key === '0') {
      this.dsitems = [];
      this.cdr.detectChanges();
      return;
    }
    this.tv = [
      { T: 'dk1', V: key },
      { T: 'c2', V: '4' },
      { T: 'c10', V: '16' },
      { T: 'c1', V: this.getOrderTypeCode() },
    ];
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1) {
          const d = r.Data?.[0]?.[0];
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
      },
    });
  }

  createPrescriptionOrder(resolve: (result: boolean) => void): void {
    if (this.ordkey !== '0') {
      resolve(true);
      return;
    }

    if (this.creatingOrder) {
      resolve(false);
      return;
    }

    const key = this.key();
    if (!key || key === '0') {
      this.srv.openDialog(
        'Prescription',
        'w',
        'Invalid patient or reference ID.'
      );
      resolve(false);
      return;
    }
    this.creatingOrder = true;
    this.tv = [
      { T: 'dk1', V: key },
      { T: 'c2', V: '2' },
      { T: 'c10', V: '16' },
    ];
    const orderType = this.orderType();
    if (orderType === 'inpatient') {
      this.tv.push({ T: 'c6', V: '1' });
    } else if (orderType === 'external') {
      this.tv.push({ T: 'c6', V: '2' });
      this.tv.push({ T: 'c3', V: this.doctorName() });
      this.tv.push({ T: 'c5', V: this.doctorPhone() });
    }

    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        this.creatingOrder = false;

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
        this.creatingOrder = false;
        this.srv.openDialog(
          'Prescription',
          'e',
          'Unable to create prescription order.'
        );
        resolve(false);
      },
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

  del(v: string, k: string): void {
    this.tv = [
      { T: 'dk1', V: v },
      { T: 'dk2', V: k },
      { T: 'c2', V: '3' },
      { T: 'c10', V: '16' },
      { T: 'c6', V: this.getOrderTypeCode() },
    ];
    this.srv.getdata('dworder', this.tv).subscribe({
      next: (r) => {
        this.res = r;
        if (r.Status == 1) {
          ghoToast('Prescription - deleted successfully.', 'warning', 2000);
          this.getPrescriptionOrders();
        } else {
          this.srv.openDialog('Medicine', 'w', r.Info);
        }
      },
      error: () => {
        this.srv.openDialog('Medicine', 'e', 'Unable to delete medicine.');
      },
    });
  }

  itemchanged(e: any): void {
    if (!e?.ID) return;
    this.selectedMedicineId = e.ID;
    this.extvals = [
      { i: 'Medicine Name', t: e.Medicine },
      { i: 'ProductID', t: e.ID },
    ];

    this.medicinekey = '0';
    this.entryhandle = Math.random();
    this.cdr.detectChanges();
  }

  private resetPrescriptionState(): void {
    this.ordkey = '0';
    this.creatingOrder = false;
    this.medicinekey = '0';
    this.selectedMedicineId = null;
    this.extvals = [];
    this.dsitems = [];
    this.medicineSearch = '';
    this.medicinePage = 0;
    this.entryhandle = Math.random();
    this.dwVisible = false;
    this.cdr.detectChanges();

    setTimeout(() => {
      this.dwVisible = true;
      this.cdr.detectChanges();
    });
  }

  private startNewPrescription(): void {
    this.resetPrescriptionState();
  }


  completePrescriptionOrder(): void {
    if (!this.dsitems?.length) {
      this.srv.openDialog(
        'Prescription',
        'w',
        'Please add at least one medicine before completing the order.'
      );
      return;
    }

    ghoToast('Prescription order added successfully.', 'success', 2500);

    this.resetPrescriptionState();
    this.close.emit();
  }
}
