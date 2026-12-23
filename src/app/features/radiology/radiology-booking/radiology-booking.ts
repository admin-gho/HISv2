import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input, model
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { ghoToast } from '../../../core/controls/ui/toast';

@Component({
    selector: 'radiology-booking',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon],
    templateUrl: './radiology-booking.html',
    styleUrl: './radiology-booking.css',
})
export class RadiologyBooking implements OnInit, OnChanges {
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
    @Output() orderIdChange = new EventEmitter<string>();

    categories: any[] = [];
    tests: any[] = [];
    orddtl: any[] = [];
    drs: any[] = [];
    drpt: any = {};
    selectedGroup: any = null;
    selectedCategory: string = '';
    drid = '0';
    ProviderNotes: string = '';
    testSearch: string = '';
    testsLoading: boolean = false;
    categoriesLoading: boolean = false;
    saving: boolean = false;
    patientSearchText: string = '';
    patientSearchOpen: boolean = false;
    patientSearchLoading: boolean = false;
    patientSearchResults: any[] = [];
    noApptMessage = '';
    readonly pageSizes = [15, 25, 50, 100];
    pageSize = 25;
    page = 0;
    ngOnInit(): void {
        this.get();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['handle'] && !changes['handle'].firstChange) {
            this.get();
        }
    }

    get filteredTests() {
        const q = this.testSearch.trim().toLowerCase();
        return this.tests.filter(t =>
            String(t.Test || '').toLowerCase().includes(q)
        );
    }

    get pageCount() {
        return Math.max(1, Math.ceil(this.filteredTests.length / this.pageSize));
    }

    get pagedTests() {
        const start = this.page * this.pageSize;
        return this.filteredTests.slice(start, start + this.pageSize);
    }

    get total() {
        return this.orddtl.reduce(
            (sum, d) => sum + (Number(d['a']) || 0),
            0
        );
    }

    private call(
        api: string,
        tv: tags[],
        title: string,
        ok: (r: any) => void,
        done: () => void = () => { }
    ) {
        this.srv.getdata(api, tv).subscribe({
            next: (r: any) => {
                done();
                if (r.Status == 1) {
                    ok(r);
                } else {
                    this.srv.openDialog(title, 'w', r.Info);
                }
                this.cdr.detectChanges();
            },
            error: () => {
                done();
                this.srv.openDialog(
                    title,
                    'e',
                    'Request failed. Please try again.'
                );
                this.cdr.detectChanges();
            },
        });
    }

    get(): void {
        const tv: tags[] = [
            { T: 'dk1', V: this.orderid() || '0' },
            { T: 'dk2', V: this.apptid() },
            { T: 'c1', V: this.isInpatient() },
            { T: 'c10', V: '1' },
        ];
        this.call('dworder', tv, 'Radiology', r => {
            this.orddtl = r.Data?.[1] || [];
            if (this.apptid() == '0') {
                this.drs = r.Data?.[2] || [];
            } else {
                this.drpt = r.Data?.[2]?.[0] || {};
                this.getCategories();
            }
        });
    }

    getCategories(): void {
        this.categoriesLoading = true;

        const tv: tags[] = [
            { T: 'c10', V: '27' },
        ];
        this.call(
            'dworder',
            tv,
            'Radiology',
            r => {
                this.categories = r.Data?.[0] || [];
            },
            () => {
                this.categoriesLoading = false;
            }
        );
    }

    testsByCategory(id: any, name: string): void {
        this.selectedGroup = id;
        this.selectedCategory = name;
        this.testSearch = '';
        this.page = 0;
        this.tests = [];
        this.testsLoading = true;
        const tv: tags[] = [
            { T: 'dk1', V: id },
            { T: 'c10', V: '28' },
        ];
        this.srv.getdata('dworder', tv).subscribe({
            next: (r: any) => {
                if (String(this.selectedGroup) !== String(id)) return;
                this.testsLoading = false;
                if (r.Status == 1) {
                    this.tests = r.Data?.[0] || [];
                } else {
                    this.srv.openDialog('Radiology', 'w', r.Info);
                }

                this.cdr.detectChanges();
            },
            error: () => {
                if (String(this.selectedGroup) !== String(id)) return;

                this.testsLoading = false;
                this.srv.openDialog(
                    'Radiology',
                    'e',
                    'Unable to load Radiology tests.'
                );
                this.cdr.detectChanges();
            },
        });
    }

    searchPatients(): void {
        const text = this.patientSearchText.trim();
        if (!text || this.patientSearchLoading) return;
        this.patientSearchOpen = true;
        this.patientSearchLoading = true;
        this.patientSearchResults = [];
        const tv: tags[] = [
            { T: 'dk1', V: text },
            { T: 'c10', V: '100' },
        ];
        this.call(
            'dwops',
            tv,
            'Patient',
            r => {
                this.patientSearchResults = r.Data?.[0] || [];
            },
            () => {
                this.patientSearchLoading = false;
            }
        );
    }

    closePatientSearch(): void {
        this.patientSearchOpen = false;
        this.patientSearchResults = [];
        this.noApptMessage = '';
    }

    selectPatient(patient: any): void {
        if (!patient?.ID) return;

        this.patientSearchText = patient.Name || patient.Phone || '';
        this.closePatientSearch();
        const doctorId = this.drid;
        const doctor =
            this.drs.find(
                d => String(d['id']) === String(doctorId)
            )?.['dr'] || 'the selected doctor';

        const tv: tags[] = [
            { T: 'dk1', V: patient.ID },
            { T: 'dk2', V: doctorId },
            { T: 'c10', V: '9' },
        ];

        this.call('dworder', tv, 'Radiology', r => {
            const appt = r.Data?.[0]?.[0];
            if (!appt) {
                this.noApptMessage =
                    `${patient.Name || 'This patient'} has no appointment with ${doctor}, so you cannot order a Radiology test.`;
                return;
            }
            this.drpt = appt;
            this.apptid.set(String(appt['id']));
            this.selectedGroup = null;
            this.selectedCategory = '';
            this.tests = [];
            this.getCategories();
        });
    }

    isAdded(test: any): boolean {
        const name = String(test.Test || '').trim().toLowerCase();
        return this.orddtl.some(
            d => String(d['d'] || '').trim().toLowerCase() === name
        );
    }

    testClicked(test: any): void {
        if (this.saving || this.isAdded(test)) return;
        this.saving = true;
        const tv: tags[] = [
            { T: 'dk1', V: test.ID },
            { T: 'dk2', V: this.orderid() || '0' },
            { T: 'c1', V: this.apptid() },
            { T: 'c6', V: '5' },
            {
                T: 'c10',
                V: this.isInpatient() === '1' ? '20' : '3',
            },
        ];
        this.call(
            'dworder',
            tv,
            'Radiology',
            r => {
                this.orddtl = r.Data?.[0] || [];
                if (this.orddtl.length) {
                    this.orderid.set(String(this.orddtl[0]['o']));
                    this.orderIdChange.emit(this.orderid());
                }
                this.saveSuccess.emit();
            },
            () => {
                this.saving = false;
            }
        );
    }

    del(id: string): void {
        if (this.saving) return;
        this.saving = true;
        const tv: tags[] = [
            { T: 'dk1', V: id },
            { T: 'dk2', V: this.orderid() },
            { T: 'c10', V: '4' },
        ];
        this.call(
            'dworder',
            tv,
            'Radiology',
            r => {
                this.orddtl = r.Data?.[0] || [];
                this.saveSuccess.emit();
                if (!this.orddtl.length) {
                    this.orderid.set('0');
                    this.ProviderNotes = '';
                    this.orderIdChange.emit('0');
                    this.close.emit();
                }
            },
            () => {
                this.saving = false;
            }
        );
    }

    savenote(): void {
        const tv: tags[] = [
            { T: 'dk1', V: this.orderid() },
            { T: 'dk2', V: this.ProviderNotes },
            { T: 'c10', V: '7' },
        ];
        this.call('dworder', tv, 'Radiology', r => {
            const msg = r.Data?.[0]?.[0]?.msg || r.Info;
            this.srv.openDialog('Radiology', 's', msg);
        });
    }

    completeOrder(): void {
        if (!this.orddtl?.length) return;
        ghoToast('Radiology order added successfully.', 'success', 2500);

        this.close.emit();
    }
    
    getCategoryIcon(name: string): string {
        const category = (name || '').toLowerCase();
        if (category.includes('ultrasound') || category.includes('usg')) {
            return 'graphic_eq';
        }
        if (category.includes('x-ray') || category.includes('xray')) {
            return 'image_search';
        }
        if (category.includes('ct scan') || category.includes('ct')) {
            return 'view_in_ar';
        }
        if (category.includes('mri')) {
            return 'scanner';
        }
        if (category.includes('mammography') || category.includes('mammogram')) {
            return 'monitor_heart';
        }

        return 'medical_services';
    }
}
