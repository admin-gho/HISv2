import {
    Component,
    inject,
    input,
    OnChanges,
    SimpleChanges,
    ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOUtitity } from '../../../services/utilities';

@Component({
    selector: 'gho-appointment-view',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './appointment-view.html',
    styleUrls: ['./appointment-view.css'],
})
export class GHOAppointmentView implements OnChanges {
    utl = inject(GHOUtitity);
    cdr = inject(ChangeDetectorRef);
    tag = input<string>('visits');
    key = input<string>('0');
    data: any = {};

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['key'] && this.key() !== '0') {
            this.loadData();
        }
    }
    loadData() {
        if (this.key() === undefined || this.key() === null || this.key() == "0" || this.key().trim() == "") {
            this.data = [];
            this.cdr.detectChanges();
            return;
        }
        this.data = {};
        this.utl.view(this.key(), this.tag()).subscribe({
            next: (r) => {
                this.data = r[0][0] ?? {};
                this.cdr.detectChanges();
            },
            error: (err) => {
                this.data = {};
                this.cdr.detectChanges();
            },

        });
    }
}