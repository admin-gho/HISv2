import {
    ChangeDetectorRef,
    Component,
    inject,
    OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';

import { catchError, throwError } from 'rxjs';

import { GHODataTable } from '../../../../../core/controls/table/table';
import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';
import { ghoresult, tags } from '../../../../../model/ghomodel';
import { GhoDatePickerComponent } from '../../../../../core/controls/calendar/gho-date-picker';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

export interface LeaveRequest {
    ID: number;
    EmployeeName: string;
    EmpRole: string;
    StartDate: string;
    EndDate?: string;
    Reason?: string;
    LeaveStatus?: string;
    ApprovalRemarks?: string;
}

@Component({
    standalone: true,
    selector: 'app-leave-history',
    imports: [CommonModule, GhoIcon, FormsModule, GHODataTable, GhoDatePickerComponent],
    templateUrl: './leave-history.html',
    styleUrl: './leave-history.css',
})
export class LeaveHistory implements OnInit {
    private srv = inject(GHOService);
    private utl = inject(GHOUtitity);
    private cdr = inject(ChangeDetectorRef);

    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    pendingLeaveRequests: any[] = [];
    fromDate = new Date();
    toDate = new Date();
    employeeName = '';
    selectedRole = '';
    selectedLeaveStatus = '';

    ngOnInit(): void {
        this.getLeaveHistory();
    }

    onFromDateSelected(date: string): void {
        this.fromDate = this.parseDate(date);
    }

    onToDateSelected(date: string): void {
        this.toDate = this.parseDate(date);
    }

    private parseDate(date: string): Date {
        const [month, day, year] = date.split('/');
        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );
    }

    getLeaveHistory(): void {
        this.tv = [];
        this.tv.push({
            T: 'dk1',
            V: this.formatDate(this.fromDate)
        });

        this.tv.push({
            T: 'dk2',
            V: this.formatDate(this.toDate)
        });

        this.tv.push({
            T: 'c1',
            V: this.employeeName.trim()
        });

        this.tv.push({
            T: 'c2',
            V: this.selectedRole
        });

        this.tv.push({
            T: 'c3',
            V: this.selectedLeaveStatus
        });

        this.tv.push({
            T: 'c10',
            V: '3'
        });

        this.srv
            .getdata('appadmin', this.tv)
            .pipe(
                catchError((err) => {
                    this.srv.openDialog(
                        'Leave History',
                        'e',
                        err?.message ?? 'Failed to load leave history.'
                    );

                    return throwError(() => err);
                })
            )
            .subscribe((r: ghoresult) => {

                if (
                    r?.Data &&
                    Array.isArray(r.Data) &&
                    r.Data.length > 0 &&
                    Array.isArray(r.Data[0])
                ) {
                    this.pendingLeaveRequests =
                        r.Data[0] as LeaveRequest[];
                } else {
                    this.pendingLeaveRequests = [];
                }

                this.cdr.detectChanges();
            });
    }

    searchLeaveHistory(): void {
        this.getLeaveHistory();
    }

    clearFilters(): void {
        this.employeeName = '';
        this.selectedRole = '';
        this.selectedLeaveStatus = '';
        this.fromDate = new Date();
        this.toDate = new Date();
        this.getLeaveHistory();
    }

    private formatDate(date: Date): string {
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const year = date.getFullYear();
        return `${month}/${day}/${year}`;
    }
}