import { ChangeDetectorRef, Component, inject, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { Payments } from "../../../core/controls/payment/payment";
import { firstValueFrom } from 'rxjs';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';
import { GhoDialog } from '../../../core/controls/ui/dialog';

@Component({
    standalone: true,
    selector: 'pharmacy-order-details',
    imports: [GhoIcon, CommonModule, Payments, GhoTabs, GhoTab, GhoTabLabel],
    templateUrl: './pharmacy-order-details.html',
    styleUrls: ['./pharmacy-order-details.css']
})
export class OrderDetails implements OnInit {
    @Input() pharmacyOrderID!: string;

    constructor(private cdr: ChangeDetectorRef) { }

    patientid: string = '0';
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    visitDate = new Date();
    idx: number = 0;
    orderDetails: any = null;
    private dialog = inject(GhoDialog);

    ngOnInit(): void {
        if (this.pharmacyOrderID) {
            this.loadData();
        }
    }

    loadData(): void {
        this.tv = [];
        this.tv.push({ T: 'dk1', V: this.pharmacyOrderID });
        this.tv.push({ T: 'c10', V: '25' });

        this.srv.getdata('dworder', this.tv).subscribe({
            next: (r: any) => {
                this.res = r;

                if (r.Status == 1) {
                    this.orderDetails = {
                        ...r.Data[0][0],
                        Details: (r.Data[1] ?? []).map((medicine: any) => ({
                            ...medicine,
                            Amount: medicine.Amount != null && medicine.Amount !== ''
                                ? Number(medicine.Amount)
                                : null
                        }))
                    };

                    this.cdr.detectChanges();
                } else {
                    this.srv.openDialog(
                        'Pharmacy Order',
                        'w',
                        r.Info
                    );
                }
            },
            error: (err) => {
                console.error('Error loading prescription order:', err);
            }
        });
    }

    get medicationTotal(): number {
        return (this.orderDetails?.Details || []).reduce(
            (total: number, medicine: any) => {
                return total + (Number(medicine.Amount) || 0);
            },
            0
        );
    }

    // ---------- template helpers ----------
    get isPending(): boolean {
        return String(this.orderDetails?.OrderStatus ?? '') === '0';
    }

    get isCompleted(): boolean {
        return String(this.orderDetails?.OrderStatus ?? '') === '1';
    }

    get statusLabel(): string {
        if (!this.orderDetails) return '—';
        return this.isPending ? 'Pending' : this.isCompleted ? 'Completed' : 'Unknown';
    }

    get itemCount(): number {
        return this.orderDetails?.Details?.length ?? 0;
    }

    get totalQty(): number {
        return (this.orderDetails?.Details ?? [])
            .reduce((sum: number, m: any) => sum + (Number(m.Quantity) || 0), 0);
    }

    get showGender(): boolean {
        const g = String(this.orderDetails?.Gender ?? '').trim();
        return !!g && g.toLowerCase() !== 'unknown';
    }

    /** Doctor is "SELF" for walk-in / external prescriptions */
    get isSelf(): boolean {
        return String(this.orderDetails?.Doctor ?? '').trim().toUpperCase() === 'SELF';
    }

    get hasExternalDoctor(): boolean {
        const d = this.orderDetails;
        return !!(d?.ExtDoctorName || d?.ExtDoctorPhone || d?.ExtClinicName);
    }

    get prescriberName(): string {
        const d = this.orderDetails;
        if (!d) return '—';
        if (this.hasExternalDoctor) return d.ExtDoctorName ? 'Dr. ' + d.ExtDoctorName : '—';
        if (this.isSelf) return 'Self / Walk-in';
        return d.Doctor ? 'Dr. ' + String(d.Doctor).trim() : '—';
    }

    get prescriberSub(): string {
        const d = this.orderDetails;
        if (this.hasExternalDoctor) return d?.ExtClinicName || 'External prescription';
        if (this.isSelf) return 'No prescribing doctor';
        return d?.Specialty || '';
    }

    get prescriberInitials(): string {
        if (this.hasExternalDoctor) return this.initials(this.orderDetails?.ExtDoctorName);
        if (this.isSelf) return 'S';
        return this.initials(this.orderDetails?.Doctor);
    }

    get prescriberPhone(): string {
        return this.phone(this.hasExternalDoctor
            ? this.orderDetails?.ExtDoctorPhone
            : this.orderDetails?.DocPhone);
    }

    initials(name: string | null | undefined): string {
        const w = String(name ?? '').trim().split(/\s+/).filter(Boolean);
        return w.length ? w.slice(0, 2).map(x => x[0]).join('').toUpperCase() : '?';
    }

    /** Hides empty or placeholder numbers like 0000000000 */
    phone(v: string | null | undefined): string {
        const s = String(v ?? '').trim();
        return !s || /^0+$/.test(s) ? '—' : s;
    }

    completeOrder(): void {
        this.dialog.open(ReusableDialogComponent, {
            bare: true,
            width: '480px',
            maxWidth: '100%',
            disableClose: true,
            data: {
                title: 'Complete Pharmacy Order',
                message: 'Are you sure you want to mark this pharmacy order as complete? Once completed, the order status will be updated.',
                type: 'question',
                confirmText: 'Complete',
                cancelText: 'Cancel',

                onConfirm: async () => {
                    return await this.completeOrderAPI();
                }
            }
        });
    }

    async completeOrderAPI(): Promise<boolean> {
        this.tv = [
            { T: 'dk1', V: this.pharmacyOrderID },
            { T: 'c10', V: '26' }
        ];

        try {
            const r: any = await firstValueFrom(
                this.srv.getdata('dworder', this.tv)
            );

            this.res = r;

            if (r.Status === 1) {
                this.utl.snaksucess(
                    r.Data?.[0]?.[0]?.msg ||
                    'Pharmacy order completed successfully.'
                );

                this.loadData();

                return true;
            }

            this.srv.openDialog(
                'Pharmacy Order',
                'w',
                r.Info || 'Unable to complete pharmacy order.'
            );

            return false;

        } catch (err: any) {
            this.srv.openDialog(
                'Pharmacy Order',
                'e',
                err?.message || 'Unable to complete pharmacy order. Please try again.'
            );

            return false;
        }
    }
}