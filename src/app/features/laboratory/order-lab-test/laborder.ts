import { ChangeDetectorRef, Component, EventEmitter, inject, OnChanges, OnInit, Output, SimpleChanges, input, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { ExternalLabTest } from '../external-lab-test/external-lab-test';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

@Component({
  selector: 'lab-order',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon, GhoTabs, GhoTab, GhoTabLabel, ExternalLabTest],
  templateUrl: './laborder.html',
})
export class LabOrder implements OnInit, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  srv = inject(GHOService);

  readonly ds = input<any>([]);
  readonly apptid = model('0');
  readonly orderid = model('0');
  readonly handle = input(0);
  readonly isInpatient = input('0');
  readonly showOrderTabs = input(true);
  @Output() saveSuccess = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  dept: any[] = [];
  heads: any[] = [];
  orddtl: any[] = [];
  drs: any[] = [];
  drpt: any = {};
  drid = '0';
  ProviderNotes: string = '';
  selectedDeptId: any = null;
  selecteddep: string = '';
  testSearch: string = '';
  testsLoading: boolean = false;
  saving: boolean = false;
  noApptMessage: string = '';
  patientSearchText: string = '';
  patientSearchOpen: boolean = false;
  patientSearchLoading: boolean = false;
  patientSearchResults: any[] = [];

  ngOnInit() {
    this.get();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['handle'] && !changes['handle'].firstChange) this.get();
  }

  readonly pageSizes = [15, 25, 50, 100];
  pageSize = 25;
  page = 0;

  get pageCount() {
    return Math.max(1, Math.ceil(this.filteredTests.length / this.pageSize));
  }

  get pagedTests() {
    const start = this.page * this.pageSize;
    return this.filteredTests.slice(start, start + this.pageSize);
  }

  get filteredTests() {
    const q = this.testSearch.trim().toLowerCase();
    return this.heads.filter((t) => t.Test.toLowerCase().includes(q));
  }

  get total() {
    return this.orddtl.reduce((sum, d) => sum + (Number(d['a']) || 0), 0);
  }

  isAdded(test: any) {
    const name = test.Test.trim().toLowerCase();
    return this.orddtl.some((d) => String(d['d']).trim().toLowerCase() === name);
  }

  /** Shared request and error handling */
  private call(api: string, tv: tags[], title: string, ok: (r: any) => void, done: () => void = () => { }) {
    const fail = (type: 'w' | 'e', message: string) => this.srv.openDialog(title, type, message);
    this.srv.getdata(api, tv).subscribe({
      next: (r: any) => {
        done();
        if (r.Status == 1) ok(r);
        else fail('w', r.Info);
        this.cdr.detectChanges();
      },
      error: () => {
        done();
        fail('e', 'Request failed. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  get() {
    const tv = [
      { T: 'dk1', V: this.orderid() },
      { T: 'dk2', V: this.apptid() },
      { T: 'c1', V: this.isInpatient() },
      { T: 'c10', V: '1' },
    ];
    this.call('dworder', tv, 'Lab Order', (r) => {
      this.dept = r.Data[0] || [];
      this.orddtl = r.Data[1] || [];
      if (this.apptid() == '0') this.drs = r.Data[2] || [];
      else this.drpt = r.Data[2]?.[0] || {};
    });
  }

  testsbydep(id: any, name: string) {
    this.selectedDeptId = id;
    this.selecteddep = name;
    this.testSearch = '';
    this.page = 0;
    this.heads = [];
    this.testsLoading = true;
    const tv = [{ T: 'dk1', V: id }, { T: 'c10', V: '2' }];
    this.srv.getdata('dworder', tv).subscribe({
      next: (r: any) => {
        if (this.selectedDeptId !== id) return; // outdated reply
        this.testsLoading = false;
        if (r.Status == 1) this.heads = r.Data[0] || [];
        else this.srv.openDialog('Lab Order', 'w', r.Info);
        this.cdr.detectChanges();
      },
      error: () => {
        if (this.selectedDeptId !== id) return;
        this.testsLoading = false;
        this.srv.openDialog('Lab Order', 'e', 'Unable to load tests.');
        this.cdr.detectChanges();
      },
    });
  }

  testclicked(test: any) {
    if (this.saving || this.isAdded(test)) return;
    this.saving = true;
    const tv = [
      { T: 'dk1', V: test.ID },
      { T: 'dk2', V: this.orderid() },
      { T: 'c1', V: this.apptid() },
      { T: 'c10', V: this.isInpatient() === '1' ? '20' : '3' },
    ];
    this.call('dworder', tv, 'Lab Order', (r) => {
      this.orddtl = r.Data[0] || [];
      if (this.orddtl.length) this.orderid.set(this.orddtl[0]['o']);
      this.saveSuccess.emit();
    }, () => (this.saving = false));
  }

  del(id: string) {
    if (this.saving) return;
    this.saving = true;
    const tv = [{ T: 'dk1', V: id }, { T: 'dk2', V: this.orderid() }, { T: 'c10', V: '4' }];
    this.call('dworder', tv, 'Lab Order', (r) => {
      this.orddtl = r.Data[0] || [];
      this.saveSuccess.emit();
      if (!this.orddtl.length) {
        this.orderid.set('0');
        this.ProviderNotes = '';
        this.close.emit();
      }
    }, () => (this.saving = false));
  }

  savenote() {
    const tv = [
      { T: 'dk1', V: this.orderid() },
      { T: 'dk2', V: this.ProviderNotes },
      { T: 'c10', V: '7' }];
    this.call('dworder', tv, 'Lab Order', (r) => this.srv.openDialog('Lab Order', 's', r.Info));
  }

  searchPatients() {
    const text = this.patientSearchText.trim();
    if (!text || this.patientSearchLoading) return;
    this.patientSearchOpen = true;
    this.patientSearchLoading = true;
    this.patientSearchResults = [];
    const tv = [{ T: 'dk1', V: text }, { T: 'c10', V: '100' }];
    this.call('dwops', tv, 'Patient',
      (r) => (this.patientSearchResults = r.Data?.[0] || []),
      () => (this.patientSearchLoading = false));
  }

  closePatientSearch() {
    this.patientSearchOpen = false;
    this.patientSearchResults = [];
    this.noApptMessage = '';
  }

  selectPatient(patient: any) {
    if (!patient?.ID) return;
    this.patientSearchText = patient.Name || patient.Phone || '';
    this.closePatientSearch();
    const doctorId = this.drid;
    const doctor = this.drs.find((d) => String(d['id']) === String(doctorId))?.['dr'] || 'the selected doctor';
    const tv = [{ T: 'dk1', V: patient.ID }, { T: 'dk2', V: doctorId }, { T: 'c10', V: '9' }];
    this.call('dworder', tv, 'Lab Order', (r) => {
      const appt = r.Data?.[0]?.[0];
      if (!appt) {
        this.noApptMessage = `${patient.Name || 'This patient'} has no appointment with ${doctor}, so you cannot order a lab test.`;
        return;
      }
      this.drpt = appt;
      this.apptid.set(appt['id']);
    });
  }

  completeLabOrder() {
    ghoToast('Lab order added successfully.', 'success', 2500);
    if (this.orddtl.length) this.close.emit();
  }
}