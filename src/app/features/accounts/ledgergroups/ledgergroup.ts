import {
    ChangeDetectorRef,
    Component,
    computed,
    EventEmitter,
    inject,
    input,
    OnChanges,
    OnInit,
    Output,
    output,
    signal,
    SimpleChanges, viewChild, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';


import { catchError, throwError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHODataTable } from '../../../core/controls/table/table';
import { tags, ghoresult } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
    selector: 'ledgergroup',
    standalone: true,
    imports: [FormsModule, CommonModule, GhoIcon, GHODataTable, GHODataWindow],
    templateUrl: './ledgergroup.html',
    styleUrl: '../../schedule.css'
})
export class LedgerGroup implements OnInit, OnChanges {
    srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);
    tv: tags[] = [];
    res: ghoresult = new ghoresult();
    isEdit: boolean = false;
    id: string = "0";
    filtersummarycolumns: string[] = ['Core'];
    filtertext = signal<string>('');

    summary = signal<any[]>([]);
    filter = signal<any[]>([]);
    ngOnInit() {
    }
    ngOnChanges(changes: SimpleChanges): void {
        if (changes['drid'] && !changes['drid'].firstChange) {
        }
    }
    rowclicked(v: string) {
        this.id = v;
        this.isEdit = true;
    }
    setfilter(t: string, v: string) {
        this.filtertext.set(v);
    }
    formatDate(date: Date): string {
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${month}/${day}/${year}`;
    }

    onSaveSuccess(e: any) {
    }
}
