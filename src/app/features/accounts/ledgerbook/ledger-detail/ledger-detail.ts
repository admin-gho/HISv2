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
    result = input<any[]>([]); // API result for the clicked ledger
    @Input() from: string = '';
    @Input() to: string = '';
    @Input() basis: string = 'voucher';
    back = output<void>();

    opening = signal<number>(0);
    entries = signal<any[]>([]);

    // Each entry with the ledger balance before and after it
    rows = computed<any[]>(() => {
        let closing = this.opening();
        return this.entries().map(e => {
            const before = closing;
            closing += e.cr - e.dr;
            return { ...e, before, closing };
        });
    });

    selectedno = signal<string>(''); // voucher number on screen
    index = computed(() => this.rows().findIndex(r => r.no === this.selectedno()));
    voucher = computed<any>(() => this.rows()[this.index()] ?? null);

    // Both sides of the voucher, Dr line first
    lines = computed<any[]>(() => {
        const v = this.voucher();
        if (!v) return [];

        const own = { account: this.ledger().LedgerName, group: SAMPLE_GROUP, notes: v.notes, primary: 'No', reconciled: 'Not applicable', dr: v.dr, cr: v.cr };
        const other = { account: v.account, group: v.group, notes: v.notes, primary: 'Yes', reconciled: this.reconciled(v), dr: v.cr, cr: v.dr };
        return v.dr ? [own, other] : [other, own];
    });

    // Other vouchers in the list with the same reference document
    related = computed<any[]>(() => {
        const v = this.voucher();
        return v?.ref ? this.rows().filter(r => r.ref === v.ref && r.no !== v.no) : [];
    });

    ngOnInit() {
        // Balance before the from date, then the vouchers inside the dates
        const before = SAMPLE.filter(e => e.date < this.from);
        this.opening.set(before.reduce((sum, e) => sum + e.cr - e.dr, SAMPLE_OPENING));
        this.entries.set(SAMPLE.filter(e => e.date >= this.from && e.date <= this.to));

        this.selectedno.set(this.entries()[0]?.no ?? ''); // open the first voucher
        console.log('Ledger detail result:', this.result()); // Debug: remove before release
    }

    // Previous (-1) or next (+1) voucher
    move(step: number) {
        const next = this.rows()[this.index() + step];
        if (next) this.selectedno.set(next.no);
    }

    print() {
        window.print();
    }

    // Exports the ledger entries of the voucher on screen
    export() {
        const csv = [
            ['Ledger A/c', 'Group', 'Notes / Description', 'Primary', 'Reconciled', 'Dr', 'Cr'],
            ...this.lines().map(l => [l.account, l.group, l.notes, l.primary, l.reconciled, l.dr, l.cr]),
        ]
            .map(line => line.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.download = `${this.voucher().no.replace(/\//g, '-')}.csv`;
        link.click();
    }

    // Only bank entries are reconciled
    reconciled(v: any): string {
        if (v.group !== 'Bank Accounts') return 'Not applicable';
        return this.day(v.reconciled) || 'Not reconciled';
    }

    // Financial year runs April to March, e.g. 2026-27
    finyear(d: string): string {
        const [year, month] = d.split('-').map(Number);
        const start = month >= 4 ? year : year - 1;
        return `${start}-${String(start + 1).slice(-2)}`;
    }

    day(d: string): string {
        return d ? formatDate(d, 'dd-MMM-yyyy', 'en-US') : '';
    }

    time(d: string): string {
        return d ? formatDate(d, 'dd-MMM-yyyy, hh:mm a', 'en-US') : '';
    }

    amt(n: number): string {
        return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    bal(n: number): string {
        return `${this.amt(Math.abs(n))} ${n < 0 ? 'Dr' : 'Cr'}`;
    }
}

// ----- Sample data: replace with result() once the API fields are known -----
const SAMPLE_OPENING = 128640;
const SAMPLE_GROUP = 'Current Liabilities';
const COMMON = { company: 'Aabind Hospital', costing: 'None', createdby: 'Accounts User 1', modifiedby: 'Accounts User 1' };
const PURCHASE = { ...COMMON, type: 'Journal', account: 'Medicine Purchase', group: 'Purchase Accounts', trans: 'Medicine purchase', chq: '', reconciled: '', reconciledby: '' };
const BANK = { ...COMMON, account: 'Bank Current Account', group: 'Bank Accounts' };
const SAMPLE: any[] = [
    { ...PURCHASE, date: '2026-12-02', no: 'PJ/2026/6291', dr: 0, cr: 14960, ref: 'MS/2199', status: 'Unpaid', notes: 'Inv. MS/2199, GRN MED/2118', createdat: '2026-12-02T10:05', modifiedat: '2026-12-02T10:05' },
    { ...BANK, date: '2026-12-05', type: 'Payment', no: 'P/2026/0821', dr: 18420, cr: 0, ref: 'MS/2164', trans: 'Supplier payment', status: 'Paid', notes: 'Payment for inv. MS/2164', chq: '004501', reconciled: '2026-12-08', reconciledby: 'Accounts User 2', createdat: '2026-12-05T11:10', modifiedat: '2026-12-05T11:10' },
    { ...PURCHASE, date: '2026-12-09', no: 'PJ/2026/6322', dr: 0, cr: 8240, ref: 'MS/2204', status: 'Paid', notes: 'Inv. MS/2204, GRN MED/2131', createdat: '2026-12-09T09:45', modifiedat: '2026-12-09T09:45' },
    { ...PURCHASE, date: '2026-12-11', no: 'PJ/2026/6347', dr: 0, cr: 26750, ref: 'MS/2210', status: 'Paid', notes: 'Inv. MS/2210, GRN MED/2149', createdat: '2026-12-11T12:20', modifiedat: '2026-12-11T12:20' },
    { ...BANK, date: '2026-12-15', type: 'Receipt', no: 'R/2026/0418', dr: 0, cr: 3150, ref: '', trans: 'Supplier refund', status: 'Received', notes: 'Refund for returned stock', chq: '118204', reconciled: '2026-12-17', reconciledby: 'Accounts User 2', createdat: '2026-12-15T15:30', modifiedat: '2026-12-15T15:30' },
    { ...BANK, date: '2026-12-17', type: 'Payment', no: 'P/2026/0845', dr: 26750, cr: 0, ref: 'MS/2210', trans: 'Supplier payment', status: 'Paid', notes: 'Payment for inv. MS/2210', narration: 'Payment for inv. MS/2210, goods received under GRN MED/2149', chq: '004512', reconciled: '2026-12-19', reconciledby: 'Accounts User 2', createdat: '2026-12-17T11:24', modifiedat: '2026-12-17T11:40' },
    { ...PURCHASE, date: '2026-12-22', no: 'PJ/2026/6402', dr: 0, cr: 11380, ref: 'MS/2221', status: 'Unpaid', notes: 'Inv. MS/2221, GRN MED/2176', createdat: '2026-12-22T10:15', modifiedat: '2026-12-22T10:15' },
    { ...COMMON, date: '2026-12-26', type: 'Payment', no: 'P/2026/0868', account: 'Cash', group: 'Cash-in-Hand', dr: 8240, cr: 0, ref: 'MS/2204', trans: 'Supplier payment', status: 'Paid', notes: 'Payment for inv. MS/2204', chq: '', reconciled: '', reconciledby: '', createdat: '2026-12-26T16:05', modifiedat: '2026-12-26T16:05' },
];