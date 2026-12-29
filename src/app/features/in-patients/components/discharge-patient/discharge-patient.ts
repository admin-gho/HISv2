
import { ChangeDetectorRef, Component, EventEmitter, Output, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of } from 'rxjs';
import { GHOService } from '../../../../services/ghosrvs';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoDateInput } from '../../../../core/controls/ui/date-input';

@Component({
    selector: 'app-discharge-patient',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon, GhoDateInput],
    templateUrl: './discharge-patient.html',
    styleUrl: './discharge-patient.css'
})
export class DischargePatientComponent {

    private srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);

    readonly admissionID = input<string | number>('0');
    @Output() close = new EventEmitter<void>();

    saving = false;
    proposedDischargeDate: Date | null = null;
    selectedCondition = '';
    selectedComments: string[] = [];
    customComment = '';

    dischargeConditionOptions = [
        { value: 'Recovered', label: 'Recovered' },
        { value: 'Improved', label: 'Improved' },
        { value: 'Stable', label: 'Stable' },
        { value: 'Unchanged', label: 'Unchanged' },
        { value: 'Deteriorated', label: 'Deteriorated' },
        { value: 'Critical', label: 'Critical' },
        { value: 'Expired', label: 'Expired' }
    ];

    dischargeCommentOptions = [
        {
            category: 'General Discharge',
            comment: 'Patient discharged in stable condition.'
        },
        {
            category: 'Treatment Completed',
            comment: 'Treatment completed successfully. Patient clinically stable.'
        },
        {
            category: 'Improved Condition',
            comment: 'Patient showed satisfactory improvement following treatment.'
        },
        {
            category: 'Fully Recovered',
            comment: 'Patient recovered and is fit for discharge.'
        },
        {
            category: 'Medication Instructions',
            comment: 'Patient advised to continue prescribed medications as directed.'
        },
        {
            category: 'Follow-Up Required',
            comment: 'Patient advised to follow up with the treating physician within 7 days.'
        },
        {
            category: 'Lab Results Pending',
            comment: 'Patient discharged with pending laboratory results. Follow-up required.'
        },
        {
            category: 'Specialist Referral',
            comment: 'Patient advised to consult the recommended specialist.'
        },
        {
            category: 'Post-Surgery',
            comment: 'Postoperative recovery satisfactory. Wound care instructions provided.'
        },
        {
            category: 'Emergency Discharge',
            comment: 'Patient stabilized and discharged with appropriate instructions.'
        },
        {
            category: 'Patient Request',
            comment: 'Patient requested discharge. Risks and follow-up recommendations discussed.'
        },
        {
            category: 'Against Medical Advice (AMA)',
            comment: 'Patient elected to leave against medical advice. Risks explained and documented.'
        },
        {
            category: 'Transfer',
            comment: 'Patient transferred to another healthcare facility for further management.'
        },
        {
            category: 'Home Care',
            comment: 'Patient discharged with instructions for home care and monitoring.'
        },
        {
            category: 'Rehabilitation',
            comment: 'Patient discharged with recommendation for continued physical rehabilitation.'
        }
    ];

    minProposedDate = new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        new Date().getDate()
    );

    get finalComment(): string {
        const predefined = this.selectedComments
            .map(category => {
                return this.dischargeCommentOptions.find(
                    item => item.category === category
                )?.comment;
            })
            .filter(Boolean);

        const custom = this.customComment.trim();

        return [...predefined, ...(custom ? [custom] : [])].join('\n');
    }

    private formatDateForApi(value: Date | null): string {
        if (!value || isNaN(value.getTime())) return '';

        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, '0');
        const day = String(value.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}T00:00:00`;
    }

    proposeDischarge(): void {
        const admissionID = String(this.admissionID() ?? '').trim();

        if (!admissionID || admissionID === '0') {
            this.srv.openDialog(
                'Discharge Proposal',
                'e',
                'Invalid admission ID.'
            );
            return;
        }

        if (!this.proposedDischargeDate) {
            this.srv.openDialog(
                'Discharge Proposal',
                'w',
                'Please select the proposed discharge date.'
            );
            return;
        }

        if (!this.selectedCondition) {
            this.srv.openDialog(
                'Discharge Proposal',
                'w',
                'Please select the discharge condition.'
            );
            return;
        }

        if (!this.finalComment.trim()) {
            this.srv.openDialog(
                'Discharge Proposal',
                'w',
                'Please select or enter a discharge comment.'
            );
            return;
        }

        const proposedDate = this.formatDateForApi(
            this.proposedDischargeDate
        );

        const tv = [
            { T: 'dk1', V: admissionID },
            { T: 'c1', V: this.selectedCondition },
            { T: 'c2', V: this.finalComment },
            { T: 'c3', V: proposedDate },
            { T: 'c10', V: '8' }
        ];

        this.saving = true;
        this.cdr.detectChanges();

        this.srv.getdata('inpatientAdmission', tv)
            .pipe(
                catchError(err => {
                    console.error('Discharge proposal error:', err);

                    this.srv.openDialog(
                        'Discharge Proposal',
                        'e',
                        err?.message || 'Unable to submit discharge proposal.'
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
                        'Discharge Proposal',
                        's',
                        r.Data?.[0]?.[0]?.msg || 'Discharge proposed successfully.'
                    );

                    this.close.emit();
                } else {
                    this.srv.openDialog(
                        'Discharge Proposal',
                        'e',
                        r.Info || 'Unable to submit discharge proposal.'
                    );
                }
            });
    }


    /** Kept in list order, which is also the order in the saved comment. */
    toggleComment(category: string, on: boolean) {
        this.selectedComments = this.dischargeCommentOptions
            .map(x => x.category)
            .filter(c => (c === category ? on : this.selectedComments.includes(c)));
    }
}
