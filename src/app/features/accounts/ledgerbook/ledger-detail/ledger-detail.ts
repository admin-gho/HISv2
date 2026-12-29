import { Component, computed, Input, input, OnInit, output, signal } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { DataTableComponent, TableCellDirective, TableColumn } from '../../../../core/controls/app-table-component/app-table-component';

@Component({
    selector: 'app-ledger-detail',
    standalone: true,
    imports: [FormsModule, CommonModule, GhoIcon, DataTableComponent, TableCellDirective],
    templateUrl: './ledger-detail.html',
    styleUrls: ['../ledgerbook.scss', './ledger-detail.scss'] // shares the Ledger Book styles
})
export class LedgerDetail implements OnInit {
    ledger = input.required<any>(); // row clicked in Ledger Book
    @Input() from: string = '';
    @Input() to: string = '';
    @Input() basis: string = 'voucher';
    back = output<void>();

    columns: TableColumn[] = [
        { key: 'date', header: 'Date', type: 'date', dateFormat: 'dd-MMM-yyyy', sortable: true },
        { key: 'type', header: 'V. Type', type: 'badge', badgeMap: { Journal: 'info', Payment: 'warning', Receipt: 'success' } },
        { key: 'no', header: 'Voucher No.', bold: true, sortable: true },
        { key: 'account', header: 'Ledger A/c' },
        { key: 'notes', header: 'Notes / Description' },
        { key: 'dr', header: 'Dr', align: 'right', sortable: true },
        { key: 'cr', header: 'Cr', align: 'right', sortable: true },
        { key: 'closing', header: 'Balance', align: 'right', format: r => this.bal(r.closing) },
    ];

    selected = signal<any>(null); // voucher shown in the side panel
    subtitle = signal<string>('');
    opening = signal<number>(0); // positive = Cr, negative = Dr
    entries = signal<any[]>([]); // oldest first

    // Add the running balance to each entry
    rows = computed(() => {
        let closing = this.opening();
        return this.entries().map(e => ({ ...e, closing: (closing += e.cr - e.dr) }));
    });
    totaldr = computed(() => this.entries().reduce((sum, e) => sum + e.dr, 0));
    totalcr = computed(() => this.entries().reduce((sum, e) => sum + e.cr, 0));
    closing = computed(() => this.opening() + this.totalcr() - this.totaldr());

    ngOnInit() {
        this.show();
    }

    show() {
        // TODO: replace with the API call for this ledger, then set opening and entries from it
        const before = SAMPLE.filter(e => e.date < this.from);
        this.opening.set(before.reduce((sum, e) => sum + e.cr - e.dr, SAMPLE_OPENING));
        this.entries.set(SAMPLE.filter(e => e.date >= this.from && e.date <= this.to));

        this.selected.set(null);
        this.subtitle.set(`Ledger No. ${this.ledger().LedgerID}, ${this.day(this.from)} to ${this.day(this.to)} by ${this.basis} date`);
    }

    print() {
        window.print();
    }

    // Download the entries as CSV
    export() {
        const csv = [this.columns.map(c => c.header), ...this.rows().map((r: any) => this.columns.map(c => r[c.key] ?? ''))]
            .map(line => line.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.download = 'ledger-detail.csv';
        link.click();
    }

    // 2026-11-03 -> 03-Nov-2026
    day(d: string): string {
        return d ? formatDate(d, 'dd-MMM-yyyy', 'en-US') : '';
    }

    // 118800 -> 1,18,800.00
    amt(n: number): string {
        return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    // 118800 -> 1,18,800.00 Cr, -500 -> 500.00 Dr
    bal(n: number): string {
        return `${this.amt(Math.abs(n))} ${n < 0 ? 'Dr' : 'Cr'}`;
    }
}

// SAMPLE DATA: delete everything below when the API is connected
const SAMPLE_OPENING = 128640;
const SAMPLE = [
    { date: '2026-12-02', type: 'Journal', no: 'PJ/2026/6291', account: 'Medicine Purchase', dr: 0, cr: 14960, notes: 'Inv. MS/2199, GRN MED/2118', chq: '', reconciled: '' },
    { date: '2026-12-05', type: 'Payment', no: 'P/2026/0821', account: 'Bank Current Account', dr: 18420, cr: 0, notes: 'Payment for inv. MS/2164', chq: '004501', reconciled: '2026-12-08' },
    { date: '2026-12-09', type: 'Journal', no: 'PJ/2026/6322', account: 'Medicine Purchase', dr: 0, cr: 8240, notes: 'Inv. MS/2204, GRN MED/2131', chq: '', reconciled: '' },
    { date: '2026-12-11', type: 'Journal', no: 'PJ/2026/6347', account: 'Medicine Purchase', dr: 0, cr: 26750, notes: 'Inv. MS/2210, GRN MED/2149', chq: '', reconciled: '' },
    { date: '2026-12-15', type: 'Receipt', no: 'R/2026/0418', account: 'Bank Current Account', dr: 0, cr: 3150, notes: 'Refund for returned stock', chq: '118204', reconciled: '2026-12-17' },
    { date: '2026-12-17', type: 'Payment', no: 'P/2026/0845', account: 'Bank Current Account', dr: 26750, cr: 0, notes: 'Payment for inv. MS/2210', chq: '004517', reconciled: '' },
    { date: '2026-12-22', type: 'Journal', no: 'PJ/2026/6402', account: 'Medicine Purchase', dr: 0, cr: 11380, notes: 'Inv. MS/2221, GRN MED/2176', chq: '', reconciled: '' },
    { date: '2026-12-26', type: 'Payment', no: 'P/2026/0868', account: 'Cash', dr: 8240, cr: 0, notes: 'Payment for inv. MS/2204', chq: '', reconciled: '' },
];