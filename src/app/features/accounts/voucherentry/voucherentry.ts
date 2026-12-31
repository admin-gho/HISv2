
import {
    Component,
    computed,
    ElementRef,
    inject,
    OnInit,
    signal,
    viewChild
} from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';

interface Ledger {
    id: number;
    name: string;
    group: string;
    cashbank?: boolean;
}

interface Entry {
    ledger: Ledger;
    dr: number;
    cr: number;
    notes: string;
}

@Component({
    selector: 'app-voucherentry',
    standalone: true,
    imports: [CommonModule, FormsModule, GhoIcon],
    templateUrl: './voucherentry.html',
    styleUrl: './voucherentry.scss',
})
export class Voucherentry implements OnInit {

    private srv = inject(GHOService);

    // Voucher types
    types = [
        { code: 'R', name: 'Receipt', icon: 'arrow_downward' },
        { code: 'P', name: 'Payment', icon: 'arrow_upward' },
        { code: 'C', name: 'Contra', icon: 'sync_alt' },
        { code: 'J', name: 'Journal', icon: 'article' },
    ];

    transtypes = ['Cash', 'Cheque', 'NEFT', 'RTGS', 'UPI', 'Card'];

    type = signal(this.types[1]);
    date = signal<string>(this.today());
    fixed = false;

    voucherno = computed(() => SAMPLE_NEXT[this.type().code]);

    finyear = computed(() => {
        const [year, month] = this.date().split('-').map(Number);
        const start = month >= 4 ? year : year - 1;

        return `${start}-${String(start + 1).slice(-2)}`;
    });

    // Ledger dropdown
    search = signal<string>('');
    cashbank = signal<boolean>(false);
    ledger = signal<Ledger | null>(null);

    ledgers = signal<Ledger[]>([]);
    loadingLedgers = signal<boolean>(false);
    ledgerLoadError = signal<string>('');

    dr: number | null = null;
    cr: number | null = null;
    notes = '';

    editing = signal<number>(-1);
    error = signal<string>('');

    menu = signal<boolean>(false);
    active = signal<number>(0);

    ledgerbox = viewChild<ElementRef<HTMLInputElement>>('ledgerbox');

    matches = computed(() => {
        const text = this.search().trim().toLowerCase();

        return this.ledgers()
            .filter(l => !this.cashbank() || l.cashbank)
            .filter(l =>
                l.name.toLowerCase().includes(text) ||
                String(l.id).startsWith(text)
            )
            .slice(0, 8);
    });

    // Voucher entries
    entries = signal<Entry[]>(SAMPLE_ENTRIES);

    recent = SAMPLE_RECENT;

    narration = 'Annual maintenance of ventilators, paid by cheque after TDS.';
    bankref = '004518';
    transtype = 'Cheque';
    invoice = 'SBS/1182';

    reconciled = false;
    reconciledon = this.today();

    // Totals
    totaldr = computed(() =>
        this.round(this.entries().reduce((sum, e) => sum + e.dr, 0))
    );

    totalcr = computed(() =>
        this.round(this.entries().reduce((sum, e) => sum + e.cr, 0))
    );

    diff = computed(() =>
        this.round(Math.abs(this.totaldr() - this.totalcr()))
    );

    short = computed(() =>
        this.totaldr() > this.totalcr() ? 'Cr' : 'Dr'
    );

    net = computed(() =>
        Math.max(this.totaldr(), this.totalcr())
    );

    words = computed(() =>
        this.inwords(this.net())
    );

    // Load ledgers from API
    ngOnInit(): void {
        this.loadLedgers();
    }

    loadLedgers(): void {
        this.loadingLedgers.set(true);
        this.ledgerLoadError.set('');

        const tv: tags[] = [
            { T: 'dk1', V: '0' },
            { T: 'c9', V: 'ledgers' },
            { T: 'c10', V: '1' },
        ];

        this.srv.getdata('dwops', tv).subscribe({
            next: (r: any) => {
                console.log('Ledger API Response:', r);

                const data = r?.Data?.[0] ?? [];

                this.ledgers.set(
                    data
                        .filter((item: any) =>
                            String(item['Is Active']).toLowerCase() === 'yes'
                        )
                        .map((item: any): Ledger => {
                            const group = item['Group'] ?? '';

                            return {
                                id: Number(item.ID),
                                name: item['Ledger Name'] ?? '',
                                group,
                                cashbank: /cash|bank/i.test(group),
                            };
                        })
                        .filter((item: Ledger) => item.id && item.name)
                );

                this.loadingLedgers.set(false);
            },
            error: (err: any) => {
                console.error('Ledger API Error:', err);
                this.ledgerLoadError.set('Failed to load ledgers.');
                this.loadingLedgers.set(false);
            },
        });
    }

    // Date handling
    today(): string {
        return formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
    }

    setdate(d: string): void {
        if (d) this.date.set(d);
    }

    moveday(step: number): void {
        const [y, m, d] = this.date().split('-').map(Number);

        this.date.set(
            formatDate(new Date(y, m - 1, d + step), 'yyyy-MM-dd', 'en-US')
        );
    }

    // Ledger search and selection
    typed(text: string): void {
        this.search.set(text);
        this.ledger.set(null);
        this.active.set(0);
        this.menu.set(true);
    }

    pick(l: Ledger): void {
        this.ledger.set(l);
        this.search.set(l.name);
        this.menu.set(false);
        this.error.set('');

        if (!this.dr && !this.cr && this.editing() < 0 && this.diff()) {
            if (this.short() === 'Cr') {
                this.cr = this.diff();
            } else {
                this.dr = this.diff();
            }
        }
    }

    keydown(e: KeyboardEvent): void {
        const last = this.matches().length - 1;

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();

            if (!this.menu()) {
                this.menu.set(true);
                return;
            }

            const next = this.active() + (e.key === 'ArrowDown' ? 1 : -1);

            this.active.set(Math.max(0, Math.min(last, next)));

        } else if (
            e.key === 'Enter' &&
            this.menu() &&
            this.matches()[this.active()]
        ) {
            e.preventDefault();
            this.pick(this.matches()[this.active()]);

        } else if (e.key === 'Escape') {
            this.menu.set(false);
        }
    }

    // Add or update entry
    add(): void {
        const ledger = this.ledger();
        const dr = this.round(Number(this.dr) || 0);
        const cr = this.round(Number(this.cr) || 0);

        if (!ledger) {
            this.error.set('Pick a ledger from the list.');
            return;
        }

        if (dr < 0 || cr < 0 || (!dr && !cr)) {
            this.error.set('Enter a Dr or Cr amount above zero.');
            return;
        }

        const entry: Entry = {
            ledger,
            dr,
            cr,
            notes: this.notes.trim()
        };

        const i = this.editing();

        this.entries.update(list =>
            i < 0
                ? [...list, entry]
                : list.map((e, n) => n === i ? entry : e)
        );

        this.clearline();
        this.ledgerbox()?.nativeElement.focus();
        this.menu.set(false);
    }

    // Edit entry
    edit(i: number): void {
        const e = this.entries()[i];

        this.editing.set(i);
        this.cashbank.set(false);
        this.ledger.set(e.ledger);
        this.search.set(e.ledger.name);

        this.dr = e.dr || null;
        this.cr = e.cr || null;
        this.notes = e.notes;

        this.error.set('');
    }

    // Remove entry
    remove(i: number): void {
        this.entries.update(list =>
            list.filter((_, n) => n !== i)
        );

        if (this.editing() === i) {
            this.clearline();
        } else if (this.editing() > i) {
            this.editing.update(n => n - 1);
        }
    }

    // Clear current entry
    clearline(): void {
        this.editing.set(-1);
        this.ledger.set(null);
        this.search.set('');

        this.dr = null;
        this.cr = null;
        this.notes = '';

        this.error.set('');
        this.menu.set(false);
    }

    // Reset voucher
    reset(): void {
        this.clearline();
        this.entries.set([]);

        this.narration = '';
        this.bankref = '';
        this.invoice = '';

        this.transtype = 'Cheque';
        this.reconciled = false;
        this.reconciledon = this.today();

        if (!this.fixed) {
            this.date.set(this.today());
        }
    }

    // Save voucher
    save(): void {
        if (!this.entries().length) {
            this.error.set('Add at least one Dr and one Cr entry.');
            return;
        }

        if (this.diff()) return;

        const voucher = {
            type: this.type().code,
            date: this.date(),
            narration: this.narration.trim(),
            bankRefNo: this.bankref.trim(),
            transType: this.transtype,
            invoiceNo: this.invoice.trim(),
            reconciledOn: this.reconciled ? this.reconciledon : null,

            entries: this.entries().map(e => ({
                ledgerId: e.ledger.id,
                debit: e.dr,
                credit: e.cr,
                notes: e.notes
            })),
        };

        console.log('Voucher to save:', voucher);
    }

    editprevious(): void {
        console.log('Edit previous voucher');
    }

    costing(e: Entry): void {
        console.log('Costing for:', e);
    }

    // Amount helpers
    round(n: number): number {
        return Math.round(n * 100) / 100;
    }

    amt(n: number): string {
        return (Number(n) || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // Amount in words
    inwords(n: number): string {
        const paise = Math.round(n * 100) % 100;
        const rupees = Math.floor(Math.round(n * 100) / 100);

        const text = this.number(rupees) || 'Zero';

        return `${text}${paise ? ` and ${this.number(paise)} Paise` : ''} Only`;
    }

    private number(n: number): string {
        if (n < 20) return ONES[n];

        if (n < 100) {
            return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
        }

        for (const [size, name] of [
            [1e7, 'Crore'],
            [1e5, 'Lakh'],
            [1e3, 'Thousand'],
            [100, 'Hundred']
        ] as [number, string][]) {
            if (n >= size) {
                return `${this.number(Math.floor(n / size))} ${name} ${this.number(n % size)}`.trim();
            }
        }

        return '';
    }
}

// Voucher number samples
const SAMPLE_NEXT: Record<string, string> = {
    R: 'R/2026/1287',
    P: 'P/2026/0846',
    C: 'C/2026/0112',
    J: 'J/2026/0413'
};

// Sample entries retained independently of the dropdown API
const SAMPLE_ENTRIES: Entry[] = [
    {
        ledger: { id: 118, name: 'SBS Medical Systems', group: 'Sundry Creditors' },
        dr: 184500,
        cr: 0,
        notes: 'Bill SBS/1182'
    },
    {
        ledger: { id: 405, name: 'Bank Charges', group: 'Indirect Expenses' },
        dr: 118,
        cr: 0,
        notes: 'Cheque charges'
    },
    {
        ledger: { id: 110, name: 'Bank Current Account', group: 'Bank Accounts' },
        dr: 0,
        cr: 180928,
        notes: 'Cheque 004518'
    }
];

const SAMPLE_RECENT = [
    { no: 'P/2026/0845', info: 'Payment, 17 Dec', amount: 26750 },
    { no: 'R/2026/1286', info: 'Receipt, 17 Dec', amount: 148200 },
    { no: 'J/2026/0412', info: 'Journal, 16 Dec', amount: 12400 },
    { no: 'C/2026/0111', info: 'Contra, 16 Dec', amount: 75000 },
];

const ONES = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven',
    'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
    'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = [
    '', '', 'Twenty', 'Thirty', 'Forty',
    'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];
