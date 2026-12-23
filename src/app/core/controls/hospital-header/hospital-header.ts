import {
    ChangeDetectorRef,
    Component,
    inject,
    OnInit
} from '@angular/core';
import { GhoIcon } from '../ui/icon';
import { catchError, EMPTY, finalize } from 'rxjs';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';

@Component({
    selector: 'app-hospital-header',
    standalone: true,
    imports: [GhoIcon],
    templateUrl: './hospital-header.html',
    styleUrl: './hospital-header.scss'
})
export class HospitalHeader implements OnInit {

    private srv = inject(GHOService);
    private cdr = inject(ChangeDetectorRef);
    tenantId = '';
    hospital: any = null;
    phoneNumbers: string[] = [];
    isLoading = false;

    ngOnInit(): void {
        this.tenantId = this.srv.getsession('tenantId') || '';
        if (this.tenantId) {
            this.loadHospitalData();
        } else {
            this.srv.openDialog(
                'Hospital Details',
                'e',
                'Tenant ID not found in session.'
            );
        }
    }

    loadHospitalData(): void {
        this.isLoading = true;
        const tv: tags[] = [
            { T: 'dk1', V: this.tenantId },
            { T: 'c10', V: '11' }
        ];
        this.srv.getdata('Tenants', tv).pipe(
            catchError((err) => {
                this.srv.openDialog(
                    'Hospital Details',
                    'e',
                    err?.message ?? 'Failed to load hospital details.'
                );
                return EMPTY;
            }),
            finalize(() => {
                this.isLoading = false;
                this.cdr.markForCheck();
            })
        ).subscribe((r: any) => {
            if (r?.Status === 1 && r?.Data?.[0]?.[0]) {
                const data = r.Data[0][0];

                this.hospital = {
                    name: data.TenantName || '',
                    logo: data.Logo || '',
                    address: data.Address || '',
                    countryCode: data.CountryCode || '',
                    phone: data.Phone || '',
                    phone1: data.Phone1 || ''
                };
                this.phoneNumbers = [
                    this.formatPhone(data.CountryCode, data.Phone),
                    this.formatPhone(data.CountryCode, data.Phone1)
                ].filter(Boolean);
            }
            this.cdr.markForCheck();
        });
    }

    /** tel: link without spaces. */
    telHref(p: string): string {
        return 'tel:' + String(p ?? '').split(' ').join('');
    }

    private formatPhone(countryCode: string, phone: string): string {
        if (!phone) return '';
        const number = String(phone).trim();
        const code = String(countryCode || '').trim();
        if (!code || number.startsWith(`+${code}`)) {
            return number.startsWith('+') ? number : `+${number}`;
        }
        return `+${code} ${number}`;
    }
}
