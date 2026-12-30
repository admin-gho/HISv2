import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, Subscription } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';
import { DataTableComponent, TableCellDirective, TableColumn } from '../../../core/controls/app-table-component/app-table-component';
import { LedgerDetail } from './ledger-detail/ledger-detail';

@Component({
    selector: 'ledgerbook',
    standalone: true,
    imports: [FormsModule, CommonModule, GhoIcon, GhoTabs, GhoTab, GhoTabLabel, DataTableComponent, TableCellDirective, LedgerDetail],
    templateUrl: './ledgerbook.html',
    styleUrl: './ledgerbook.scss'
})
export class LedgerBook implements OnInit {
    srv = inject(GHOService);
    tv: tags[] = [];
    private sub?: Subscription;
    private detailsub?: Subscription;

    basis: string = 'voucher';
    from: string = formatDate(new Date(), 'yyyy-MM-01', 'en-US');
    to: string = formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    ledger: string = '';

    idx = signal<number>(0);
    opened = signal<any[]>([]);

    columns: TableColumn[] = [
        {
            key: 'TransactionDate',
            header: 'Date',
            sortable: true,
            format: r => this.day(r.TransactionDate)
        },
        {
            key: 'VoucherType',
            header: 'Type',
            sortable: true
        },
        {
            key: 'VoucherNumber',
            header: 'Voucher No.',
            sortable: true
        },
        {
            key: 'LedgerName',
            header: 'Ledger Name',
            sortable: true,
            bold: true
        },
        {
            key: 'Notes',
            header: 'Notes',
            sortable: true
        },
        {
            key: 'Debit',
            header: 'Dr',
            align: 'right',
            sortable: true,
            format: r => this.amt(r.Debit)
        },
        {
            key: 'Credit',
            header: 'Cr',
            align: 'right',
            sortable: true,
            format: r => this.amt(r.Credit)
        },
        {
            key: 'RunningBalance',
            header: 'Balance',
            align: 'right',
            sortable: true,
            format: r => this.amt(r.RunningBalance)
        }
    ];
    loading = signal<boolean>(false);
    subtitle = signal<string>('');
    filtertext = signal<string>('');
    allrows = signal<any[]>([]);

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
        const filter = {
            ledgerId: null,
            fromDate: this.from || null,
            toDate: this.to || null,
            dateBasis: this.basis === 'voucher' ? 'V' : 'R',
            companyId: null,
        };

        this.tv = [];
        this.tv.push({ T: 'c1', V: JSON.stringify(filter) });
        this.tv.push({ T: 'c10', V: '2' });

        this.loading.set(true);
        this.allrows.set([]);
        this.filtertext.set(this.ledger.trim());
        this.subtitle.set(`${this.ledger.trim() || 'All ledgers'}, ${this.day(this.from)} to ${this.day(this.to)} by ${this.basis} date`);

        this.sub?.unsubscribe();
        this.sub = this.srv
            .getdata('accounts', this.tv)
            .pipe(
                catchError((err) => {
                    this.loading.set(false);
                    this.srv.openDialog('Ledger Book', 'e', err?.message ?? 'Failed to load ledger book.');
                    throw err;
                }),
            )
            .subscribe((r: any) => {
                this.loading.set(false);
                this.allrows.set((r?.Data ?? r)?.[0] ?? []);
            });
    }

    total(key: string): number {
        return this.rows().reduce((sum, r) => sum + (Number(r[key]) || 0), 0);
    }

    rowclicked(row: any) {
        const { from, to, basis } = this;

        const filter = {
            accountVoucherId: row.AccountVoucherID,
            fromDate: from || null,
            toDate: to || null,
            dateBasis: basis === 'voucher' ? 'V' : 'R',
            companyId: null,
        };

        const tv: tags[] = [
            { T: 'c1', V: JSON.stringify(filter) },
            { T: 'c10', V: '2' },
        ];

        this.detailsub?.unsubscribe();

        this.detailsub = this.srv
            .getdata('accounts', tv)
            .subscribe((r: any) => {
                this.opened.set([{
                    ledger: row,
                    result: r?.Data ?? r ?? [],
                    from,
                    to,
                    basis
                }]);

                this.idx.set(1);
            });
    }

    print() {
        window.print();
    }

    export() {
        const csv = [this.columns.map(c => c.header), ...this.rows().map(r => this.columns.map(c => r[c.key] ?? ''))]
            .map(line => line.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        link.download = 'ledger-book.csv';
        link.click();
    }

    day(d: string): string {
        return d ? formatDate(d, 'dd-MMM-yyyy', 'en-US') : '';
    }

    amt(n: number): string {
        return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
}