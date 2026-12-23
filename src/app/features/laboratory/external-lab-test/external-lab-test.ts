import { ChangeDetectorRef, Component, EventEmitter, inject, Output, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOUtitity } from '../../../services/utilities';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';

export interface ExternalLabReferral {
    PatientID: string;
    DoctorName: string;
    PhoneNumber: string;
    ClinicName: string;
}

@Component({
    selector: 'external-lab-test',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon, GHODataWindow],
    templateUrl: './external-lab-test.html',
    styleUrl: './external-lab-test.css',
})
export class ExternalLabTest {
    @Output() createPatient = new EventEmitter<void>();
    @Output() closeOrder = new EventEmitter<void>();
    private cdr = inject(ChangeDetectorRef);
    private utl = inject(GHOUtitity);
    private srv = inject(GHOService);

    editoj = viewChild<GHODataWindow>('editoj');
    isEdit = false;
    isPatientLoading = false;
    selectedPatient: string | null = null;
    patientInfo: any = {};
    referralDetails = { DoctorName: '', PhoneNumber: '', ClinicName: '' };
    dept: any[] = [];
    heads: any[] = [];
    orddtl: any[] = [];
    orderid = '0';
    selectedDeptId: any = null;
    selecteddep = '';
    testSearch = '';
    testsLoading = false;
    saving = false;
    showLabBooking = false;
    isLoadingDepartments = false;
    patientSearchText = '';
    patientSearchOpen = false;
    patientSearchLoading = false;
    patientSearchResults: any[] = [];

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

    get canShowLabBooking(): boolean {
        return !!(
            this.selectedPatient &&
            this.patientInfo?.ID &&
            !this.isPatientLoading &&
            this.referralDetails.DoctorName.trim() &&
            /^[0-9]{10}$/.test(this.referralDetails.PhoneNumber) &&
            this.referralDetails.ClinicName.trim()
        );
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

    onPhoneInput(event: Event) {
        const input = event.target as HTMLInputElement;
        input.value = input.value.replace(/[^0-9]/g, '').slice(0, 10);
        this.referralDetails.PhoneNumber = input.value;
    }

    openAddPatient() {
        this.isEdit = true;
        setTimeout(() => this.editoj()?.retrievedata('patient', 'Patient', 'xx', '0'));
    }

    closeEdit() {
        this.isEdit = false;
    }

    /** Shared request and error handling */
    private call(api: string, tv: tags[], ok: (r: any) => void, done: () => void = () => { }) {
        const fail = (type: 'w' | 'e', message: string) => this.srv.openDialog('External Lab Order', type, message);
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

    searchPatients() {
        const text = this.patientSearchText.trim();
        if (!text || this.patientSearchLoading) return;
        this.patientSearchOpen = true;
        this.patientSearchLoading = true;
        this.patientSearchResults = [];
        this.call('dwops', [{ T: 'dk1', V: text }, { T: 'c10', V: '100' }],
            (r) => (this.patientSearchResults = r.Data?.[0] || []),
            () => (this.patientSearchLoading = false));
    }

    closePatientSearch() {
        this.patientSearchOpen = false;
        this.patientSearchResults = [];
    }

    selectPatient(patient: any) {
        if (patient?.ID) this.onPatientChanged(patient.ID);
    }

    onPatientSaveSuccess(data: any) {
        const id = data?.[0];
        if (!id) return console.error('Patient ID not found:', data);
        this.closeEdit();
        this.onPatientChanged(id);
    }

    onPatientChanged(event: any) {
        const id = Array.isArray(event) ? event[0] : event;
        this.clearPatient();
        if (!id) return;
        this.selectedPatient = String(id);
        this.loadPatient();
    }

    loadPatient() {
        const id = this.selectedPatient;
        if (!id) return;
        this.isPatientLoading = true;
        this.utl.view(id, 'patient').subscribe({
            next: (r: any) => {
                if (this.selectedPatient !== id) return;
                this.patientInfo = r?.[0]?.[0] || {};
                this.isPatientLoading = false;
                this.cdr.detectChanges();
            },
            error: () => {
                if (this.selectedPatient !== id) return;
                this.isPatientLoading = false;
                this.cdr.detectChanges();
            },
        });
    }

    clearPatient() {
        this.selectedPatient = null;
        this.patientInfo = {};
        this.isPatientLoading = false;
        this.patientSearchText = '';
        this.closePatientSearch();
        this.referralDetails = { DoctorName: '', PhoneNumber: '', ClinicName: '' };
        this.resetLabBooking();
    }

    resetLabBooking() {
        this.showLabBooking = false;
        this.orderid = '0';
        this.dept = [];
        this.heads = [];
        this.orddtl = [];
        this.selectedDeptId = null;
        this.selecteddep = '';
        this.testSearch = '';
        this.isLoadingDepartments = false;
    }

    openLabBooking() {
        if (!this.canShowLabBooking) return;
        this.showLabBooking = true;
        this.getLabOrder();
    }

    getLabOrder() {
        this.isLoadingDepartments = true;
        const tv = [{ T: 'dk1', V: this.orderid }, { T: 'dk2', V: '0' }, { T: 'c1', V: '2' }, { T: 'c10', V: '1' }];
        this.call('dworder', tv, (r) => {
            this.dept = r.Data[0] || [];
            this.orddtl = r.Data[1] || [];
            if (this.orddtl.length) this.orderid = String(this.orddtl[0]['o']);
        }, () => (this.isLoadingDepartments = false));
    }

    testsbydep(id: any, name: string) {
        this.selectedDeptId = id;
        this.selecteddep = name;
        this.testSearch = '';
        this.heads = [];
        this.testsLoading = true;
        this.call('dworder', [{ T: 'dk1', V: id }, { T: 'c10', V: '2' }],
            (r) => {
                if (this.selectedDeptId === id) this.heads = r.Data[0] || [];
            },
            () => {
                if (this.selectedDeptId === id) this.testsLoading = false;
            });
    }

    testclicked(test: any) {
        if (this.saving || this.isAdded(test) || !this.canShowLabBooking) return;
        this.saving = true;
        const tv = [
            { T: 'dk1', V: test.ID },
            { T: 'dk2', V: this.orderid || '0' },
            { T: 'c1', V: this.selectedPatient! },
            { T: 'c2', V: '1' },
            { T: 'c3', V: this.referralDetails.DoctorName.trim() },
            { T: 'c4', V: this.referralDetails.PhoneNumber },
            { T: 'c5', V: this.referralDetails.ClinicName.trim() },
            { T: 'c10', V: '3' },
        ];
        this.call('dworder', tv, (r) => {
            this.orddtl = r.Data?.[0] || [];
            if (this.orddtl.length) this.orderid = String(this.orddtl[0]['o']);
        }, () => (this.saving = false));
    }

    del(id: string) {
        if (this.saving) return;
        this.saving = true;
        const tv = [{ T: 'dk1', V: id }, { T: 'dk2', V: this.orderid }, { T: 'c10', V: '4' }];
        this.call('dworder', tv, (r) => {
            this.orddtl = r.Data?.[0] || [];
            if (!this.orddtl.length) this.orderid = '0';
        }, () => (this.saving = false));
    }

    completeLabOrder() {
        ghoToast('Lab order added successfully.', 'success', 2500);
        if (this.orddtl.length) this.closeOrder.emit();
    }
}