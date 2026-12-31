import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';
import { DataTableComponent, TableCellDirective, TableColumn } from '../../../core/controls/app-table-component/app-table-component';
import { LedgerDetail } from './ledger-detail/ledger-detail';

type LedgerRow = {
    AccountVoucherID?: number | null;
    TransactionDate?: string | null;
    VoucherType?: string | null;
    VoucherNumber?: string | null;
    LedgerName?: string | null;
    Notes?: string | null;
    Debit?: number | null;
    Credit?: number | null;
    RunningBalance?: number | null;
    OpeningBalance?: number | null;
    ClosingBalance?: number | null;
};

type AmountKey = 'OpeningBalance' | 'Debit' | 'Credit' | 'ClosingBalance';
type OpenedLedger = { ledger: LedgerRow; result: any[]; from: string; to: string; basis: string };

@Component({
    selector: 'ledgerbook',
    standalone: true,
    imports: [FormsModule, GhoIcon, GhoTabs, GhoTab, GhoTabLabel, DataTableComponent, TableCellDirective, LedgerDetail],
    templateUrl: './ledgerbook.html',
    styleUrl: './ledgerbook.scss'
})
export class LedgerBook implements OnInit {
    private srv = inject(GHOService);
    private listsub?: Subscription;
    private detailsub?: Subscription;

    basis = 'voucher';
    from = formatDate(new Date(), 'yyyy-MM-01', 'en-US');
    to = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    ledger = '';

    idx = signal(0);
    opened = signal<OpenedLedger[]>([]);

    loading = signal(false);
    subtitle = signal('');
    filtertext = signal('');
    allrows = signal<LedgerRow[]>([]);

    columns: TableColumn[] = [
        { key: 'TransactionDate', header: 'Date', sortable: true, format: r => this.day(r.TransactionDate) },
        { key: 'VoucherType', header: 'Type', sortable: true },
        { key: 'VoucherNumber', header: 'Voucher No.', sortable: true },
        { key: 'LedgerName', header: 'Ledger Name', sortable: true, bold: true },
        { key: 'Notes', header: 'Notes', sortable: true },
        { key: 'Debit', header: 'Dr', align: 'right', sortable: true, format: r => this.amt(r.Debit) },
        { key: 'Credit', header: 'Cr', align: 'right', sortable: true, format: r => this.amt(r.Credit) },
        { key: 'RunningBalance', header: 'Balance', align: 'right', sortable: true, format: r => this.amt(r.RunningBalance) },
    ];

    rows = computed(() => {
        const text = this.filtertext().toLowerCase();
        return this.allrows().filter(r => (r.LedgerName ?? '').toLowerCase().includes(text));
    });

    opening = computed(() => this.total('OpeningBalance'));
    totaldr = computed(() => this.total('Debit'));
    totalcr = computed(() => this.total('Credit'));
    closing = computed(() => this.total('ClosingBalance'));

    ngOnInit() {
        this.show();
    }

    show() {
        const text = this.ledger.trim();
        const tv: tags[] = [
            { T: 'c1', V: JSON.stringify({ ledgerId: null, ...this.filter() }) },
            { T: 'c10', V: '2' },
        ];

        this.loading.set(true);
        this.allrows.set([]);
        this.filtertext.set(text);
        this.subtitle.set(`${text || 'All ledgers'}, ${this.day(this.from)} to ${this.day(this.to)} by ${this.basis} date`);

        this.listsub?.unsubscribe();
        this.listsub = this.srv.getdata('accounts', tv).subscribe({
            next: (r: any) => {
                this.loading.set(false);
                this.allrows.set((r?.Data ?? r)?.[0] ?? []);
            },
            error: (err: any) => {
                this.loading.set(false);
                this.failed('Ledger Book', err, 'Failed to load ledger book.');
            },
        });
    }

    rowclicked(row: LedgerRow) {
        const { from, to, basis } = this;
        const tv: tags[] = [
            { T: 'dk1', V: String(row.AccountVoucherID) },
            { T: 'c1', V: JSON.stringify(this.filter()) },
            { T: 'c10', V: '2' },
        ];

        this.detailsub?.unsubscribe();
        this.detailsub = this.srv.getdata('accounts', tv).subscribe({
            next: (r: any) => {
                this.opened.set([{ ledger: row, result: r?.Data?.[0] ?? [], from, to, basis }]);
                this.idx.set(1);
            },
            error: (err: any) => this.failed('Ledger Detail', err, 'Failed to load voucher details.'),
        });
    }

    print() {
        window.print();
    }

    export() {
        const csv = [
            this.columns.map(c => c.header),
            ...this.rows().map(r => this.columns.map(c => r[c.key as keyof LedgerRow] ?? '')),
        ]
            .map(line => line.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.download = 'ledger-book.csv';
        link.click();
    }

    day(d?: string | null): string {
        return d ? formatDate(d, 'dd-MMM-yyyy', 'en-US') : '';
    }

    amt(n?: number | null): string {
        return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    private total(key: AmountKey): number {
        return this.rows().reduce((sum, r) => sum + (Number(r[key]) || 0), 0);
    }

    private filter() {
        return {
            fromDate: this.from || null,
            toDate: this.to || null,
            dateBasis: this.basis === 'voucher' ? 'V' : 'R',
            companyId: null,
        };
    }

    private failed(title: string, err: any, message: string) {
        console.error(`${title} API error:`, err);
        this.srv.openDialog(title, 'e', err?.message ?? message);
    }
}