
import { Component, computed, Input, input, OnInit, output, signal } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { GhoIcon } from '../../../../core/controls/ui/icon';

@Component({
    selector: 'app-ledger-detail',
    standalone: true,
    imports: [CommonModule, GhoIcon],
    templateUrl: './ledger-detail.html',
    styleUrls: ['../ledgerbook.scss', './ledger-detail.scss']
})
export class LedgerDetail implements OnInit {

    ledger = input.required<any>();
    result = input<any[]>([]);

    @Input() from: string = '';
    @Input() to: string = '';
    @Input() basis: string = 'voucher';

    back = output<void>();

    entries = signal<any[]>([]);
    selectedno = signal<string>('');

    // Map API response to the component's display model
    mappedEntries = computed(() =>
        this.entries().map(e => ({
            id: e.AccountVoucherID,
            detailId: e.AccountVoucherDetailID,
            ledgerId: e.LedgerID,
            accountLedgerId: e.AccountLedgerID,

            no: e.VoucherNumber,
            type: this.voucherType(e.VoucherType),
            date: e.VoucherDate,

            dr: Number(e.Debit) || 0,
            cr: Number(e.Credit) || 0,

            narration: e.Narration,
            notes: e.Notes,
            chq: e.ChequeNo,
            reconciled: e.ReconcileDate,

            account: e.LedgerName
        }))
    );

    voucher = computed<any>(() =>
        this.mappedEntries().find(
            e => e.no === this.selectedno()
        ) ?? null
    );

    index = computed(() =>
        this.mappedEntries().findIndex(
            e => e.no === this.selectedno()
        )
    );

    // API currently returns the selected voucher's detail rows.
    // Do not manufacture the opposite ledger entry.
    lines = computed<any[]>(() => {
        return this.entries().map(e => ({
            account: e.LedgerName,
            notes: e.Notes || e.Narration || '-',
            reconciled: this.day(e.ReconcileDate) || 'Not reconciled',
            dr: Number(e.Debit) || 0,
            cr: Number(e.Credit) || 0
        }));
    });

    // Current response does not contain opening or closing balances.
    opening = computed(() => 0);

    rows = computed<any[]>(() => {
        let balance = this.opening();

        return this.mappedEntries().map(e => {
            const before = balance;
            balance += e.cr - e.dr;

            return {
                ...e,
                before,
                closing: balance
            };
        });
    });

    related = computed<any[]>(() => []);

    ngOnInit() {
        console.log('Ledger Detail Result:', this.result());

        this.entries.set(this.result() ?? []);

        this.selectedno.set(
            this.mappedEntries()[0]?.no ?? ''
        );
    }

    voucherType(type: string): string {
        const types: Record<string, string> = {
            P: 'Payment',
            R: 'Receipt',
            J: 'Journal',
            C: 'Contra',
            S: 'Sales',
            B: 'Purchase'
        };

        return types[type] ?? type ?? 'Voucher';
    }

    move(step: number) {
        const next = this.mappedEntries()[this.index() + step];

        if (next) {
            this.selectedno.set(next.no);
        }
    }

    print() {
        window.print();
    }

    export() {
        const v = this.voucher();
        if (!v) return;

        const csv = [
            ['Ledger A/c', 'Notes', 'Reconciled', 'Dr', 'Cr'],
            ...this.lines().map(l => [
                l.account, l.notes, l.reconciled, l.dr, l.cr
            ])
        ]
            .map(line =>
                line.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')
            )
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(
            new Blob([csv], { type: 'text/csv' })
        );
        link.download = `${v.no}.csv`;
        link.click();

        URL.revokeObjectURL(link.href);
    }

    reconciled(v: any): string {
        return this.day(v.reconciled) || 'Not reconciled';
    }

    finyear(d: string): string {
        if (!d) return '-';

        const date = new Date(d);
        const year = date.getFullYear();
        const start = date.getMonth() >= 3 ? year : year - 1;

        return `${start}-${String(start + 1).slice(-2)}`;
    }

    day(d: string): string {
        return d ? formatDate(d, 'dd-MMM-yyyy', 'en-US') : '';
    }

    time(d: string): string {
        return d
            ? formatDate(d, 'dd-MMM-yyyy, hh:mm a', 'en-US')
            : '';
    }

    amt(n: number): string {
        return (Number(n) || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    bal(n: number): string {
        return `${this.amt(Math.abs(n))} ${n < 0 ? 'Dr' : 'Cr'}`;
    }
}
