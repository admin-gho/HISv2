
import {
  ChangeDetectorRef,
  Component,
  OnChanges,
  OnInit,
  SimpleChanges,
  input
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { PatientDischargePrint } from '../patient-discharge-print/patient-discharge-print';

import { ReusableDialogComponent, ReusableDialogData } from '../../../../core/controls/reusable-dialog/reusable-dialog';

import { catchError, finalize, of } from 'rxjs';
import { GHOService } from '../../../../services/ghosrvs';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDateInput } from '../../../../core/controls/ui/date-input';
import { GhoDialog } from '../../../../core/controls/ui/dialog';

type SummaryMode = 'empty' | 'view' | 'edit';

@Component({
  selector: 'app-discharge-summary',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, GhoIcon, PatientDischargePrint, GhoDateInput],
  templateUrl: './discharge-summary.html',
  styleUrl: './discharge-summary.css'
})
export class DischargeSummaryComponent implements OnChanges, OnInit {

  readonly admissionID = input<string | number>('0');
  readonly admissionDetails = input<any>(null);
  readonly patientDetails = input<any>(null);

  userRole: string = (sessionStorage.getItem('rol') ?? '')
    .replace(/["'\s]/g, '')
    .toUpperCase();

  summaryForm: any;
  tv: any[] = [];

  summaryMode: SummaryMode = 'empty';
  summaryData: any = null;
  isDischargeBladeOpen: boolean = false;

  loading = false;
  saving = false;
  hasSummary = false;

  dischargeTypeOptions = [
    { id: 1, label: 'Normal Discharge' },
    { id: 2, label: 'Transfer' },
    { id: 3, label: 'Referred to Another Hospital' },
    { id: 4, label: 'LAMA / DAMA' },
    { id: 5, label: 'Absconded' },
    { id: 6, label: 'Expired' },
    { id: 7, label: 'Other' }
  ];

  dischargeConditionOptions = [
    { value: 'Recovered', label: 'Recovered' },
    { value: 'Improved', label: 'Improved' },
    { value: 'Stable', label: 'Stable' },
    { value: 'Unchanged', label: 'Unchanged' },
    { value: 'Deteriorated', label: 'Deteriorated' },
    { value: 'Critical', label: 'Critical' },
    { value: 'Expired', label: 'Expired' }
  ];

  private readonly ADD_MODE = '5';
  private readonly GET_MODE = '6';
  private readonly UPDATE_MODE = '7';

  constructor(
    private fb: FormBuilder,
    private srv: GHOService,
    private cdr: ChangeDetectorRef,
    private dialog: GhoDialog
  ) {
    this.summaryForm = this.fb.group({
      summary: ['', Validators.required],
      dischargeDiagnosis: [''],
      procedures: [''],
      treatmentGiven: [''],
      hospitalCourse: [''],
      dischargeMedications: [''],
      followUpInstructions: [''],
      dischargeCondition: [''],
      dischargeType: [null],
      dischargeDate: [null]
    });

    this.summaryForm.disable();
  }
  ngOnInit(): void {
    this.getDischargeSummary();
  }

  private dischargePatient(admissionID: string): void {
    const tv = [
      { T: 'dk1', V: admissionID },
      { T: 'c10', V: '11' }
    ];

    this.saving = true;
    this.cdr.detectChanges();

    this.srv.getdata('inpatientAdmission', tv)
      .pipe(
        catchError(err => {
          console.error('Discharge API error:', err);

          this.srv.openDialog(
            'Discharge Patient',
            'e',
            err?.message ?? 'Unable to discharge patient.'
          );

          return of(null);
        }),
        finalize(() => {
          this.saving = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe((r: any) => {

        if (!r) return;

        if (r.Status == 1) {

          this.srv.openDialog(
            'Discharge Patient',
            's',
            'Patient discharged successfully.'
          );

          this.closeDischargeBlade();

        } else {

          this.srv.openDialog(
            'Discharge Patient',
            'e',
            r.Info || 'Unable to discharge patient.'
          );

        }

      });
  }
  confirmDischarge(): void {
    const id = String(this.admissionID() ?? '').trim();
    if (!id || id === '0') {
      this.srv.openDialog(
        'Discharge Patient',
        'e',
        'Invalid Admission ID.'
      );
      return;
    }

    if (this.saving || this.loading) return;
    const dialogData: ReusableDialogData = {
      title: 'Confirm Discharge',
      message: 'Are you sure you want to discharge this patient?',
      type: 'question',
      confirmText: 'Discharge',
      cancelText: 'Cancel'
    };

    this.dialog.open(ReusableDialogComponent, {
      bare: true,
      width: '420px',
      disableClose: true,
      data: dialogData
    }).afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.dischargePatient(id);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['admissionID']) {
      this.getDischargeSummary();
    }
  }

  toList(value: any): string[] {
    return String(value ?? '')
      .split(/\r?\n/)
      .map(item => item.trim())
      .filter(item => item.length > 0);
  }

  getDischargeTypeLabel(id: any): string {
    const match = this.dischargeTypeOptions.find(
      t => t.id === Number(id)
    );

    return match ? match.label : '';
  }

  conditionClass(condition: any): string {
    switch (String(condition ?? '')) {
      case 'Recovered':
      case 'Improved':
      case 'Stable':
        return 'chip-good';

      case 'Unchanged':
      case 'Deteriorated':
        return 'chip-warn';

      case 'Critical':
      case 'Expired':
        return 'chip-critical';

      default:
        return 'chip-neutral';
    }
  }


  getDischargeSummary(): void {
    const id = String(this.admissionID() ?? '').trim();

    if (!id || id === '0') {
      this.summaryData = null;
      this.hasSummary = false;
      this.summaryMode = 'empty';
      this.summaryForm.reset();
      this.summaryForm.disable();
      this.cdr.detectChanges();
      return;
    }

    this.loading = true;
    this.cdr.detectChanges();

    const tv = [
      { T: 'dk1', V: id },
      { T: 'c10', V: this.GET_MODE }
    ];

    this.srv.getdata('inpatientAdmission', tv)
      .pipe(
        catchError(err => {
          console.error('Unable to load discharge summary:', err);

          this.srv.openDialog(
            'Discharge Summary',
            'e',
            err?.message ?? 'Unable to load discharge summary.'
          );

          return of(null);
        }),
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe((r: any) => {
        if (!r) return;

        const data = r.Data?.[0]?.[0];

        if (r.Status == 1 && data) {
          this.summaryData = data;
          this.hasSummary = true;
          this.summaryMode = 'view';

          this.patchSummaryForm(data);
          this.summaryForm.disable();
        } else {
          this.summaryData = null;
          this.hasSummary = false;
          this.summaryMode = 'empty';

          this.summaryForm.reset();
          this.summaryForm.disable();
        }

        this.cdr.detectChanges();
      });
  }

  private patchSummaryForm(data: any): void {
    this.summaryForm.patchValue({
      summary: data.Summary ?? '',
      dischargeDiagnosis: data.DischargeDiagnosis ?? '',
      procedures: data.Procedures ?? '',
      treatmentGiven: data.TreatmentGiven ?? '',
      hospitalCourse: data.HospitalCourse ?? '',
      dischargeMedications: data.DischargeMedications ?? '',
      followUpInstructions: data.FollowUpInstructions ?? '',
      dischargeCondition: data.DischargeCondition ?? '',
      dischargeType: data.DischargeType != null
        ? Number(data.DischargeType)
        : null,
      dischargeDate: this.parseDate(data.DischargeDate)
    });
  }


  private parseDate(value: any): Date | null {
    if (!value) return null;

    if (value instanceof Date) {
      if (isNaN(value.getTime())) return null;

      return new Date(
        value.getFullYear(),
        value.getMonth(),
        value.getDate()
      );
    }

    const dateString = String(value).trim();
    const match = dateString.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);

      const date = new Date(year, month, day);

      if (
        date.getFullYear() !== year ||
        date.getMonth() !== month ||
        date.getDate() !== day
      ) {
        return null;
      }

      return date;
    }

    const date = new Date(dateString);

    if (isNaN(date.getTime())) return null;

    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );
  }

  private formatDateForApi(value: Date | string | null): string {
    if (!value) return '';

    const date = value instanceof Date
      ? value
      : this.parseDate(value);

    if (!date || isNaN(date.getTime())) return '';

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}T00:00:00`;
  }

  openDischargeBlade(): void {
    this.isDischargeBladeOpen = true;
    this.cdr.detectChanges();
  }

  closeDischargeBlade(): void {
    this.isDischargeBladeOpen = false;
    this.cdr.detectChanges();
  }


  addSummary(): void {
    this.hasSummary = false;
    this.summaryData = null;

    this.summaryForm.reset({
      summary: '',
      dischargeDiagnosis: '',
      procedures: '',
      treatmentGiven: '',
      hospitalCourse: '',
      dischargeMedications: '',
      followUpInstructions: '',
      dischargeCondition: '',
      dischargeType: null,
      dischargeDate: null
    });

    this.summaryForm.enable();
    this.summaryMode = 'edit';

    this.cdr.detectChanges();
  }


  editSummary(): void {
    if (!this.summaryData) return;

    this.patchSummaryForm(this.summaryData);
    this.summaryForm.enable();
    this.summaryMode = 'edit';

    this.cdr.detectChanges();
  }


  cancelEdit(): void {
    if (this.hasSummary && this.summaryData) {
      this.patchSummaryForm(this.summaryData);
      this.summaryForm.disable();
      this.summaryMode = 'view';
    } else {
      this.summaryForm.reset();
      this.summaryForm.disable();
      this.summaryMode = 'empty';
    }

    this.cdr.detectChanges();
  }


  saveSummary(): void {
    if (this.summaryForm.invalid) {
      this.summaryForm.markAllAsTouched();
      return;
    }

    const id = String(this.admissionID() ?? '').trim();

    if (!id || id === '0') {
      this.srv.openDialog(
        'Discharge Summary',
        'e',
        'Invalid Admission ID.'
      );
      return;
    }

    const formValue = this.summaryForm.getRawValue();
    const summary = String(formValue.summary ?? '').trim();

    if (!summary) {
      this.summaryForm.controls.summary.setErrors({
        required: true
      });
      return;
    }

    const dischargeDate = this.formatDateForApi(
      formValue.dischargeDate
    );

    const isUpdate = !!this.summaryData && this.hasSummary;

    const tv = [
      { T: 'dk1', V: id },
      { T: 'dk2', V: String(formValue.dischargeType ?? '') },
      { T: 'c1', V: summary },
      { T: 'c2', V: String(formValue.dischargeDiagnosis ?? '') },
      { T: 'c3', V: String(formValue.procedures ?? '') },
      { T: 'c4', V: String(formValue.treatmentGiven ?? '') },
      { T: 'c5', V: String(formValue.hospitalCourse ?? '') },
      { T: 'c6', V: String(formValue.dischargeMedications ?? '') },
      { T: 'c7', V: String(formValue.followUpInstructions ?? '') },
      { T: 'c8', V: String(formValue.dischargeCondition ?? '') },
      { T: 'c9', V: dischargeDate },
      {
        T: 'c10',
        V: isUpdate ? this.UPDATE_MODE : this.ADD_MODE
      }
    ];

    this.saving = true;
    this.cdr.detectChanges();

    this.srv.getdata('inpatientAdmission', tv)
      .pipe(
        catchError(err => {
          console.error('Unable to save discharge summary:', err);

          this.srv.openDialog(
            'Discharge Summary',
            'e',
            err?.message ?? 'Unable to save discharge summary.'
          );

          return of(null);
        }),
        finalize(() => {
          this.saving = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe((r: any) => {
        if (!r) return;

        if (r.Status == 1) {
          this.srv.openDialog(
            'Discharge Summary',
            's',
            isUpdate
              ? 'Discharge summary updated successfully.'
              : 'Discharge summary saved successfully.'
          );

          this.getDischargeSummary();
        } else {
          this.srv.openDialog(
            'Discharge Summary',
            'e',
            r.Info || 'Unable to save discharge summary.'
          );
        }
      });
  }
}
