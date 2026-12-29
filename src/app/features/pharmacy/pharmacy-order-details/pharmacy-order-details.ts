import {
  ChangeDetectorRef,
  Component,
  inject,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { Payments } from "../../../core/controls/payment/payment";
import { firstValueFrom, Subscription } from 'rxjs';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';
import { GhoDialog } from '../../../core/controls/ui/dialog';

@Component({
    standalone: true,
    selector: 'pharmacy-order-details',
    imports: [
        GhoIcon,
        CommonModule,
        Payments,
        GhoTabs,
        GhoTab,
        GhoTabLabel
    ],
    templateUrl: './pharmacy-order-details.html',
    styleUrls: ['./pharmacy-order-details.css']
})
export class OrderDetails implements OnChanges, OnDestroy {

    readonly pharmacyOrderID = input<string>();

    constructor(private cdr: ChangeDetectorRef) { }

    patientid: string = '0';
    srv = inject(GHOService);
    utl = inject(GHOUtitity);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    visitDate = new Date();
    idx: number = 0;
    orderDetails: any = null;
    loading = false;

    private loadSub?: Subscription;

    private dialog = inject(GhoDialog);

    // Detect pharmacy order ID changes
    ngOnChanges(changes: SimpleChanges): void {
        const pharmacyOrderID = this.pharmacyOrderID();
        if (
            changes['pharmacyOrderID'] &&
            pharmacyOrderID &&
            pharmacyOrderID !== '0'
        ) {
            this.loadData();
        }
    }

    ngOnDestroy(): void {
        this.loadSub?.unsubscribe();
    }

    // Load pharmacy order details
    loadData(): void {
        // Cancel any earlier request so an old response can't hide the new spinner
        this.loadSub?.unsubscribe();

        this.loading = true;
        this.orderDetails = null;
        this.cdr.markForCheck();

        this.tv = [
            { T: 'dk1', V: this.pharmacyOrderID() },
            { T: 'c10', V: '25' }
        ];

        this.loadSub = this.srv.getdata('dworder', this.tv).subscribe({
            next: (r: any) => {
                this.loading = false;
                this.res = r;

                if (r.Status == 1 && r.Data?.[0]?.[0]) {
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
                    this.orderDetails = null;
                    this.cdr.detectChanges();

                    this.srv.openDialog(
                        'Pharmacy Order',
                        'w',
                        r.Info || 'No pharmacy order details found.'
                    );
                }
            },
            error: (err: any) => {
                this.loading = false;
                this.cdr.detectChanges();
                console.error('Error loading pharmacy order:', err);
            }
        });
    }

    // Calculate medication total
    get medicationTotal(): number {
        return (this.orderDetails?.Details || []).reduce(
            (total: number, medicine: any) => {
                return total + (Number(medicine.Amount) || 0);
            },
            0
        );
    }

    // Status helpers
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

    // Prescriber helpers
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
        return this.phone(
            this.hasExternalDoctor
                ? this.orderDetails?.ExtDoctorPhone
                : this.orderDetails?.DocPhone
        );
    }

    initials(name: string | null | undefined): string {
        const w = String(name ?? '').trim().split(/\s+/).filter(Boolean);

        return w.length
            ? w.slice(0, 2).map(x => x[0]).join('').toUpperCase()
            : '?';
    }

    // Hide empty or placeholder numbers
    phone(v: string | null | undefined): string {
        const s = String(v ?? '').trim();

        return !s || /^0+$/.test(s) ? '—' : s;
    }

    // Complete order confirmation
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

    // Complete order API
    async completeOrderAPI(): Promise<boolean> {
        this.tv = [
            { T: 'dk1', V: this.pharmacyOrderID() },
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