import {
    ChangeDetectorRef,
    Component,
    EventEmitter,
    inject,
    Output,
    viewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHOUtitity } from '../../../services/utilities';
import { GHOService } from '../../../services/ghosrvs';
import { tags, ghoresult } from '../../../model/ghomodel';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';

@Component({
    selector: 'external-radiology-test',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon, GHODataWindow],
    templateUrl: './external-radiology-test.html',
    styleUrl: './external-radiology-test.css'
})
export class ExternalRadiologyTest {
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

    referralDetails = {
        DoctorName: '',
        PhoneNumber: '',
        ClinicName: ''
    };

    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    categories: any[] = [];
    tests: any[] = [];
    orddtl: any[] = [];
    orderid = '0';
    selectedGroup = '';
    selectedCategory = '';
    showRadiologyBooking = false;
    categoriesLoading = false;
    testsLoading = false;
    isLoadingOrder = false;
    patientSearchText = '';
    patientSearchOpen = false;
    patientSearchLoading = false;
    patientSearchResults: any[] = [];
    patientSearchColumns: string[] = [];
    testSearch = '';

    readonly pageSizes = [15, 25, 50, 100];
    pageSize = 25;
    page = 0;

    get canShowRadiologyBooking(): boolean {
        return !!(
            this.selectedPatient &&
            this.patientInfo?.ID &&
            !this.isPatientLoading &&
            this.referralDetails.DoctorName.trim() &&
            /^[0-9]{10}$/.test(this.referralDetails.PhoneNumber) &&
            this.referralDetails.ClinicName.trim()
        );
    }

    get filteredTests(): any[] {
        const q = this.testSearch.trim().toLowerCase();
        if (!q) return this.tests;
        return this.tests.filter(t =>
            String(t.Test || '').toLowerCase().includes(q)
        );
    }

    get pageCount(): number {
        return Math.max(
            1,
            Math.ceil(this.filteredTests.length / this.pageSize)
        );
    }

    get pagedTests(): any[] {
        const start = this.page * this.pageSize;
        return this.filteredTests.slice(
            start,
            start + this.pageSize
        );
    }

    get total(): number {
        return this.orddtl.reduce(
            (sum, d) => sum + (Number(d['a']) || 0),
            0
        );
    }

    isAdded(test: any): boolean {
        const name = String(test.Test || '').trim().toLowerCase();
        return this.orddtl.some(
            d => String(d['d'] || '').trim().toLowerCase() === name
        );
    }

    onTestSearchChange(): void {
        this.page = 0;
    }

    onPageSizeChange(): void {
        this.page = 0;
    }

    previousPage(): void {
        if (this.page > 0) {
            this.page--;
        }
    }

    nextPage(): void {
        if (this.page < this.pageCount - 1) {
            this.page++;
        }
    }

    openAddPatient(): void {
        this.isEdit = true;
        setTimeout(() => {
            this.editoj()?.retrievedata('patient', 'Patient', 'xx', '0');
        });
    }

    closeEdit(): void {
        this.isEdit = false;
    }

    searchPatients(): void {
        const searchText = this.patientSearchText.trim();
        if (!searchText || this.patientSearchLoading) return;
        this.patientSearchOpen = true;
        this.patientSearchLoading = true;
        this.patientSearchResults = [];
        const tv: tags[] = [
            { T: 'dk1', V: searchText },
            { T: 'c10', V: '100' }
        ];

        this.srv.getdata('dwops', tv).subscribe({
            next: (r) => {
                this.patientSearchLoading = false;

                if (r.Status == 1) {
                    this.patientSearchResults = r.Data?.[0] || [];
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

    onPatientSearchInput(): void {
        this.patientSearchOpen = false;
        this.patientSearchResults = [];
        this.patientSearchColumns = [];
    }

    selectPatient(patient: any): void {
        if (!patient?.ID) return;

        this.patientSearchText = patient.Name || patient.Phone || '';
        this.closePatientSearch();
        this.onPatientChanged(patient.ID);
    }

    closePatientSearch(): void {
        this.patientSearchOpen = false;
        this.patientSearchResults = [];
        this.patientSearchColumns = [];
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
        const patientId = Array.isArray(event) ? event[0] : event;
        this.resetRadiologyBooking();
        this.selectedPatient = patientId ? String(patientId) : null;
        if (this.selectedPatient) {
            this.resetReferralDetails();
            this.loadPatient();
        } else {
            this.patientInfo = {};
            this.isPatientLoading = false;
            this.resetReferralDetails();
        }
    }

    loadPatient(): void {
        if (!this.selectedPatient) return;

        this.isPatientLoading = true;
        this.patientInfo = {};

        this.utl.view(this.selectedPatient, 'patient').subscribe({
            next: (r: any) => {
                this.patientInfo = Array.isArray(r) && r?.[0]?.[0]
                    ? r[0][0]
                    : {};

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

        this.closePatientSearch();
        this.resetReferralDetails();
        this.resetRadiologyBooking();
    }

    resetReferralDetails(): void {
        this.referralDetails = {
            DoctorName: '',
            PhoneNumber: '',
            ClinicName: ''
        };

        this.patientSearchText = '';
        this.closePatientSearch();
    }

    openRadiologyBooking(): void {
        if (!this.canShowRadiologyBooking) return;

        this.showRadiologyBooking = true;

        this.getRadiologyOrder();
        this.getCategories();
    }

    resetRadiologyBooking(): void {
        this.showRadiologyBooking = false;

        this.orderid = '0';

        this.categories = [];
        this.tests = [];
        this.orddtl = [];

        this.selectedGroup = '';
        this.selectedCategory = '';

        this.categoriesLoading = false;
        this.testsLoading = false;
        this.isLoadingOrder = false;

        this.testSearch = '';
        this.page = 0;
    }

    getRadiologyOrder(): void {
        if (!this.selectedPatient) return;

        this.isLoadingOrder = true;

        const tv: tags[] = [
            { T: 'dk1', V: this.orderid },
            { T: 'dk2', V: '0' },
            { T: 'c1', V: '2' },
            { T: 'c10', V: '1' }
        ];

        this.srv.getdata('dworder', tv)
            .pipe(
                catchError((err) => {
                    this.isLoadingOrder = false;

                    this.srv.openDialog(
                        'External Radiology Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;
                this.isLoadingOrder = false;

                if (r.Status == 1) {
                    this.orddtl = r.Data?.[1] || [];

                    if (this.orddtl.length > 0) {
                        this.orderid = String(this.orddtl[0]['o']);
                    }

                    this.cdr.detectChanges();
                } else {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'w',
                        this.res.Info
                    );
                }
            });
    }

    getCategories(): void {
        this.categoriesLoading = true;

        this.categories = [];
        this.tests = [];
        this.selectedGroup = '';
        this.selectedCategory = '';

        const tv: tags[] = [
            { T: 'c10', V: '27' }
        ];

        this.srv.getdata('dworder', tv)
            .pipe(
                catchError((err) => {
                    this.categoriesLoading = false;

                    this.srv.openDialog(
                        'External Radiology Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;

                if (r.Status == 1) {
                    this.categories = r.Data?.[0] || [];
                } else {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'w',
                        this.res.Info
                    );
                }

                this.categoriesLoading = false;
                this.cdr.detectChanges();
            });
    }

    testsByCategory(id: string, name: string): void {
        this.selectedGroup = String(id);
        this.selectedCategory = name;

        this.tests = [];
        this.testSearch = '';
        this.page = 0;
        this.testsLoading = true;

        const tv: tags[] = [
            { T: 'dk1', V: id },
            { T: 'c10', V: '28' }
        ];

        this.srv.getdata('dworder', tv)
            .pipe(
                catchError((err) => {
                    this.testsLoading = false;

                    this.srv.openDialog(
                        'External Radiology Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;

                if (r.Status == 1) {
                    this.tests = r.Data?.[0] || [];
                } else {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'w',
                        this.res.Info
                    );
                }

                this.testsLoading = false;
                this.cdr.detectChanges();
            });
    }

    testclicked(r: any): void {
        if (!this.canShowRadiologyBooking) return;

        this.addTestToOrder(r['ID']);
    }

    addTestToOrder(testId: string): void {
        if (!this.selectedPatient || !this.canShowRadiologyBooking) return;

        const tv: tags[] = [
            { T: 'dk1', V: testId },
            { T: 'dk2', V: this.orderid || '0' },
            { T: 'c1', V: this.selectedPatient },
            { T: 'c2', V: '1' },
            { T: 'c3', V: this.referralDetails.DoctorName.trim() },
            { T: 'c4', V: this.referralDetails.PhoneNumber.trim() },
            { T: 'c5', V: this.referralDetails.ClinicName.trim() },
            { T: 'c6', V: '5' },
            { T: 'c10', V: '3' }
        ];

        this.srv.getdata('dworder', tv)
            .pipe(
                catchError((err) => {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;

                if (r.Status == 1) {
                    this.orddtl = r.Data?.[0] || [];

                    if (this.orddtl.length > 0) {
                        this.orderid = String(this.orddtl[0]['o']);
                    }

                    this.cdr.detectChanges();
                } else {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'w',
                        this.res.Info
                    );
                }
            });
    }

    del(testId: string): void {
        const tv: tags[] = [
            { T: 'dk1', V: testId },
            { T: 'dk2', V: this.orderid },
            { T: 'c10', V: '4' }
        ];

        this.srv.getdata('dworder', tv)
            .pipe(
                catchError((err) => {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'e',
                        err?.message ?? 'Please try again.'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;

                if (r.Status == 1) {
                    this.orddtl = r.Data?.[0] || [];

                    if (this.orddtl.length === 0) {
                        this.orderid = '0';
                    }

                    this.cdr.detectChanges();
                } else {
                    this.srv.openDialog(
                        'External Radiology Order',
                        'w',
                        this.res.Info
                    );
                }
            });
    }

    // completeRadiologyOrder(): void {
    //     if (!this.orddtl?.length) return;


    // }

    completeRadiologyOrder(): void {
        if (!this.orddtl?.length) return;
        ghoToast('Radiology order added successfully.', 'success', 2500);

        this.closeOrder.emit();
    }
}
