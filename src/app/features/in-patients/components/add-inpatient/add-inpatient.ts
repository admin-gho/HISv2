
import {
    ChangeDetectorRef,
    Component,
    EventEmitter,
    inject,
    OnInit,
    Output,
    viewChild
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { GHODataWindow } from '../../../../core/controls/datawindow/datawindow';
import { GHOUtitity } from '../../../../services/utilities';
import { GHOService } from '../../../../services/ghosrvs';
import { ghoresult, tags } from '../../../../model/ghomodel';
import { GhoIcon } from '../../../../core/controls/ui/icon';

@Component({
    selector: 'add-inpatient',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon, GHODataWindow],
    templateUrl: './add-inpatient.html',
    styleUrl: './add-inpatient.css'
})
export class AddInpatient implements OnInit {

    @Output() closeAdmission = new EventEmitter<void>();
    private cdr = inject(ChangeDetectorRef);
    private utl = inject(GHOUtitity);
    private srv = inject(GHOService);

    editoj = viewChild<GHODataWindow>('editoj');
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    isEdit:boolean = false;
    selectedPatient: string | null = null;
    patientInfo: any = {};
    isPatientLoading: boolean = false;
    patientSearchText:string = '';
    patientSearchOpen: boolean = false;
    patientSearchLoading: boolean = false;
    patientSearchResults: any[] = [];
    patientSearchColumns: string[] = [];
    drs: any[] = [];
    doctorsLoading: boolean = false;
    rooms: any[] = [];
    roomsLoading:boolean = false;
    admissionDetails = {
        DoctorID: '0',
        AdmissionDateTime: '',
        Diagnosis: '',
        Priority: 'Normal',
        ReferringDoctor: '',
        BystanderName: '',
        BystanderPhone: '',
        Ward: '',
        RoomCategory: '',
        Room: '',
        Bed: ''
    };
    // wards: string[] = [];
    isSubmitting: boolean = false;

    ngOnInit(): void {
        this.setAdmissionDate();
        this.loadDoctors();
        this.loadRooms();
    }

    private setAdmissionDate(): void {
        const now = new Date();
        const localDateTime = new Date(
            now.getTime() - now.getTimezoneOffset() * 60000
        );
        this.admissionDetails.AdmissionDateTime =
            localDateTime.toISOString().slice(0, 16);
    }

    loadDoctors(): void {
        this.doctorsLoading = true;
        this.tv = [
            { T: 'dk1', V: '0' },
            { T: 'dk2', V: '0' },
            { T: 'c1', V: '0' },
            { T: 'c10', V: '1' }
        ];
        this.srv.getdata('dworder', this.tv).subscribe({
            next: (r) => {
                this.res = r;
                this.doctorsLoading = false;
                if (r.Status == 1) {
                    this.drs = r.Data?.[2] || [];
                } else {
                    this.drs = [];
                    this.srv.openDialog('Admission', 'w', r.Info);
                }
                this.cdr.detectChanges();
            },
            error: () => {
                this.doctorsLoading = false;
                this.drs = [];
                this.srv.openDialog(
                    'Admission',
                    'e',
                    'Unable to load doctors.'
                );
                this.cdr.detectChanges();
            }
        });
    }


    searchPatients(): void {
        const searchText = this.patientSearchText.trim();
        if (!searchText || this.patientSearchLoading) return;
        this.patientSearchOpen = true;
        this.patientSearchLoading = true;
        this.patientSearchResults = [];
        this.patientSearchColumns = [];
        this.tv = [
            { T: 'dk1', V: searchText },
            { T: 'c10', V: '100' }
        ];
        this.srv.getdata('dwops', this.tv).subscribe({
            next: (r) => {
                this.res = r;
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

    // selectPatient(patient: any): void {
    //     if (!patient?.ID) return;
    //     this.patientSearchText = '';
    //     this.closePatientSearch();
    //     this.onPatientChanged(patient.ID);
    // }
    selectPatient(patient: any): void {
    if (!patient?.ID) return;

    this.patientSearchText = '';
    this.closePatientSearch();

    this.onPatientChanged(patient.ID, patient);
}

    closePatientSearch(): void {
        this.patientSearchOpen = false;
        this.patientSearchResults = [];
        this.patientSearchColumns = [];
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


    // onPatientChanged(patientId: any): void {
    //     this.selectedPatient = patientId
    //         ? String(patientId)
    //         : null;
    //     this.patientInfo = {};
    //     if (!this.selectedPatient) {
    //         this.isPatientLoading = false;
    //         return;
    //     }
    //     this.isPatientLoading = true;
    //     this.loadPatient();
    // }
    onPatientChanged(patientId: any, patientData?: any): void {
    this.selectedPatient = patientId ? String(patientId) : null;

    this.patientInfo = patientData ? { ...patientData } : {};

    if (!this.selectedPatient) {
        this.isPatientLoading = false;
        return;
    }

    this.isPatientLoading = true;
    this.loadPatient();
}

    // loadPatient(): void {
    //     if (!this.selectedPatient) return;
    //     this.isPatientLoading = true;
    //     this.patientInfo = {};
    //     this.utl.view(this.selectedPatient, 'patient').subscribe({
    //         next: (r: any) => {
    //             if (Array.isArray(r) && r?.[0]?.[0]) {
    //                 this.patientInfo = r[0][0];
    //             } else {
    //                 this.patientInfo = {};

    //                 this.srv.openDialog(
    //                     'Patient',
    //                     'w',
    //                     'Unable to retrieve patient details.'
    //                 );
    //             }
    //             this.isPatientLoading = false;
    //             this.cdr.detectChanges();
    //         },
    //         error: (err: any) => {
    //             console.error('Patient API error:', err);
    //             this.patientInfo = {};
    //             this.isPatientLoading = false;
    //             this.srv.openDialog(
    //                 'Patient',
    //                 'e',
    //                 'Unable to load patient details.'
    //             );
    //             this.cdr.detectChanges();
    //         }
    //     });
    // }

    loadPatient(): void {
    if (!this.selectedPatient) return;

    this.isPatientLoading = true;

    this.utl.view(this.selectedPatient, 'patient').subscribe({
        next: (r: any) => {
            const details = r?.[0]?.[0] || {};

            if (details?.ID || this.patientInfo?.ID) {
                this.patientInfo = {
                    ...this.patientInfo,
                    ...details,
                    DOB:
                        details['Date Of Birth'] ||
                        details['Date of Birth'] ||
                        details.DOB ||
                        this.patientInfo?.['Date Of Birth'] ||
                        this.patientInfo?.['Date of Birth'] ||
                        this.patientInfo?.DOB ||
                        '-'
                };
            } else {
                this.patientInfo = {};
                this.srv.openDialog(
                    'Patient',
                    'w',
                    'Unable to retrieve patient details.'
                );
            }

            this.isPatientLoading = false;
            this.cdr.detectChanges();
        },
        error: (err: any) => {
            console.error('Patient API error:', err);

            this.isPatientLoading = false;

            this.srv.openDialog(
                'Patient',
                'e',
                'Unable to load patient details.'
            );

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
        this.admissionDetails = {
            DoctorID: '0',
            AdmissionDateTime: '',
            Diagnosis: '',
            Priority: 'Normal',
            ReferringDoctor: '',
            BystanderName: '',
            BystanderPhone: '',
            Ward: '',
            RoomCategory: '',
            Room: '',
            Bed: ''
        };
        this.setAdmissionDate();
    }


    get canSubmitAdmission(): boolean {
        return !!(
            this.selectedPatient &&
            this.patientInfo?.ID &&
            !this.isPatientLoading &&
            this.admissionDetails.DoctorID !== '0' &&
            this.admissionDetails.AdmissionDateTime &&
            this.admissionDetails.Diagnosis.trim() &&
            this.admissionDetails.Ward &&
            this.admissionDetails.Room.trim() &&
            this.admissionDetails.Bed.trim()
        );
    }


    resetAdmission(): void {
        this.clearPatient();
    }

    close(): void {
        this.closeAdmission.emit();
    }


    loadRooms(): void {
        this.roomsLoading = true;
        this.tv = [
            { T: 'c10', V: '9' }
        ];
        this.srv.getdata('inpatientAdmission', this.tv).subscribe({
            next: (r) => {
                this.roomsLoading = false;
                if (r.Status == 1) {
                    this.rooms = r.Data?.[0] || [];
                } else {
                    this.rooms = [];
                    this.srv.openDialog('Admission', 'w', r.Info);
                }
                this.cdr.detectChanges();
            },
            error: () => {
                this.roomsLoading = false;
                this.rooms = [];
                this.srv.openDialog(
                    'Admission',
                    'e',
                    'Unable to load vacant beds.'
                );
                this.cdr.detectChanges();
            }
        });
    }

    get availableLocations(): any[] {
        const locations = new Map<number, string>();
        this.rooms.forEach(r => {
            locations.set(Number(r.LocationID), r.LocationName);
        });
        return Array.from(locations, ([LocationID, LocationName]) => ({
            LocationID,
            LocationName
        }));
    }

    get availableBedTypes(): string[] {
        if (!this.admissionDetails.Ward) return [];
        return [...new Set(
            this.rooms
                .filter(r =>
                    String(r.LocationID) === String(this.admissionDetails.Ward)
                )
                .map(r => r.BedTypeID)
        )].sort();
    }


    get filteredBeds(): any[] {
        if (!this.admissionDetails.Ward ||
            !this.admissionDetails.RoomCategory) {
            return [];
        }
        return this.rooms.filter(r =>
            String(r.LocationID) === String(this.admissionDetails.Ward) &&
            String(r.BedTypeID) === String(this.admissionDetails.RoomCategory) &&
            r.BedStatus === 'VC'
        );
    }


    getBedTypeLabel(type: string): string {
        const labels: Record<string, string> = {
            GEN: 'General',
            SINGLEAC: 'Single AC',
            DOUBLE: 'Double',
            DELUXSINGLE: 'Deluxe Single',
            '126 AC': '126 AC',
            'DELUXE AC': 'Deluxe AC'
        };
        return labels[type] || type;
    }

    onWardChange(): void {
        this.admissionDetails.RoomCategory = '';
        this.admissionDetails.Room = '';
        this.admissionDetails.Bed = '';
    }

    onBedTypeChange(): void {
        this.admissionDetails.Room = '';
        this.admissionDetails.Bed = '';
    }

    onBedChange(bedId: string): void {
        const bed = this.rooms.find(
            r => String(r.BedID) === String(bedId)
        );
        this.admissionDetails.Room = bed?.BedNo || '';
    }

    submitAdmission(): void {
        if (!this.canSubmitAdmission || this.isSubmitting) return;
        const selectedBed = this.rooms.find(
            r => String(r.BedID) === String(this.admissionDetails.Bed)
        );
        if (!selectedBed) {
            this.srv.openDialog('Admission', 'w', 'Please select a valid vacant bed.');
            return;
        }
        const admissionDate = this.admissionDetails.AdmissionDateTime;
        const admissionData = {
            BedID: selectedBed.BedID,
            BedNo: selectedBed.BedNo,
            AdmissionDate: admissionDate.length === 16
                ? `${admissionDate}:00`
                : admissionDate,
            LocationID: selectedBed.LocationID,
            Diagnosis: this.admissionDetails.Diagnosis.trim(),
            ByStanderName: this.admissionDetails.BystanderName,
            ByStanderPhone: this.admissionDetails.BystanderPhone
        };
        this.tv = [
            { T: 'dk1', V: String(this.selectedPatient) },
            { T: 'dk2', V: String(this.admissionDetails.DoctorID) },
            { T: 'c1', V: JSON.stringify(admissionData) },
            { T: 'c10', V: '10' }
        ];
        this.isSubmitting = true;
        this.srv.getdata('inpatientAdmission', this.tv).subscribe({
            next: (r) => {
                this.res = r;
                this.isSubmitting = false;

                if (r.Status == 1) {
                    this.srv.openDialog(
                        'Admission',
                        's',
                        r.Info || 'Patient admitted successfully.'
                    );
                    this.closeAdmission.emit();
                } else {
                    this.srv.openDialog(
                        'Admission',
                        'w',
                        r.Info || 'Unable to admit patient.'
                    );
                }
                this.cdr.detectChanges();
            },
            error: (err) => {
                console.error('Patient admission error:', err);
                this.isSubmitting = false;
                this.srv.openDialog(
                    'Admission',
                    'e',
                    'Unable to admit patient. Please try again.'
                );
                this.cdr.detectChanges();
            }
        });
    }
}
