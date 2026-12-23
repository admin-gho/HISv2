import {
  Component,
  EventEmitter,
  inject,
  OnInit,
  Output,
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { GhoIcon } from '../ui/icon';

import {
    FormArray,
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';

import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { ghoresult, tags } from '../../../model/ghomodel';
import { catchError } from 'rxjs';

export type ShareMethod =
    | 'sms'
    | 'email'
    | 'whatsapp';

export interface ShareItem {
    id?: string | number;
    type: string;
    title: string;
    subtitle?: string;
    date?: string;
    fileName?: string;
    fileSize?: string;
    fileType?: string;
    url?: string;
}

export interface ShareRequest {
    method: ShareMethod;
    recipient: string;
    subject?: string;
    message?: string;
    item: ShareItem;
}

export interface Country {
    CountryID: number;
    CountryName: string;
    CountryCode: string;
    MinLength: number;
    MaxLength: number;
    CurrencyCode: string;
}

@Component({
    selector: 'share',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        GhoIcon
    ],
    templateUrl: './share.html',
    styleUrls: ['./share.css']
})
export class ShareComponent implements OnInit {

    readonly item = input<ShareItem>(undefined);

    readonly title = input('Share');

    readonly showPreview = input(true);

    readonly isLoading = input(false);

    @Output() send = new EventEmitter<ShareRequest>();

    shareForm: FormGroup;

    errorMessage = '';

    srv = inject(GHOService);

    utl = inject(GHOUtitity);

    tv: tags[] = [];

    res: ghoresult = new ghoresult();

    countryList: Country[] = [];

    readonly messageMaxLength = 500;

    readonly methods: { value: ShareMethod; label: string; icon: string }[] = [
        { value: 'sms', label: 'SMS', icon: 'sms' },
        { value: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
        { value: 'email', label: 'Email', icon: 'mail' }
    ];

    constructor(private fb: FormBuilder) {
        this.shareForm = this.fb.group({
            shares: this.fb.array([
                this.createShareRow()
            ]),
            subject: [''],
            message: [
                '',
                Validators.maxLength(this.messageMaxLength)
            ]
        });
    }

    ngOnInit(): void {
        this.getCountryList();
    }

    getCountryList(): void {
        this.tv = [];

        this.tv.push({
            T: 'action',
            V: 'country'
        });

        this.tv.push({
            T: 'c10',
            V: '99'
        });

        this.srv.getdata('Lists', this.tv)
            .pipe(
                catchError((err) => {
                    this.countryList = [];

                    this.srv.openDialog(
                        'Country',
                        'e',
                        err?.Info || 'Unable to load countries'
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;

                if (r.Status == 1) {
                    this.countryList = r.Data?.[0] || [];
                } else {
                    this.countryList = [];

                    this.srv.openDialog(
                        'Country',
                        'w',
                        this.res.Info
                    );
                }
            });
    }

    get shares(): FormArray {
        return this.shareForm.get('shares') as FormArray;
    }

    private createShareRow(): FormGroup {
        return this.fb.group({
            method: [
                'sms',
                Validators.required
            ],
            countryId: [
                null,
                Validators.required
            ],
            phone: [
                '',
                Validators.pattern(/^[0-9]+$/)
            ],
            email: [
                '',
                Validators.email
            ]
        });
    }

    addShare(): void {
        this.shares.push(this.createShareRow());

        this.errorMessage = '';
    }

    removeShare(index: number): void {
        if (this.shares.length === 1) {
            return;
        }

        this.shares.removeAt(index);

        this.errorMessage = '';
    }

    /** Called by the SMS / WhatsApp / Email toggle buttons */
    setMethod(index: number, method: ShareMethod): void {
        if (this.getMethod(index) === method) {
            return;
        }

        this.shares.at(index).get('method')?.setValue(method);

        this.onMethodChange(index);
    }

    onMethodChange(index: number): void {
        const row = this.shares.at(index);

        row.patchValue({
            phone: '',
            email: '',
            countryId: null
        });

        row.get('phone')?.markAsUntouched();
        row.get('email')?.markAsUntouched();
        row.get('countryId')?.markAsUntouched();

        this.errorMessage = '';
    }

    onCountryChange(index: number): void {
        const row = this.shares.at(index);

        row.get('phone')?.setValue('');
        row.get('phone')?.markAsUntouched();
        row.get('phone')?.updateValueAndValidity();

        row.get('countryId')?.markAsTouched();

        this.errorMessage = '';
    }

    onPhoneInput(index: number): void {
        const control = this.shares.at(index).get('phone');

        const value = String(control?.value || '')
            .replace(/\D/g, '');

        if (control?.value !== value) {
            control?.setValue(value);
        }

        this.errorMessage = '';
    }

    getMethod(index: number): ShareMethod {
        return this.shares.at(index)
            .get('method')?.value as ShareMethod;
    }

    isPhoneMethod(index: number): boolean {
        const method = this.getMethod(index);

        return method === 'sms' || method === 'whatsapp';
    }

    isEmailMethod(index: number): boolean {
        return this.getMethod(index) === 'email';
    }

    getRecipient(index: number): string {
        const row = this.shares.at(index);

        const method = this.getMethod(index);

        if (method === 'sms' || method === 'whatsapp') {
            return (row.get('phone')?.value || '').trim();
        }

        return (row.get('email')?.value || '').trim();
    }

    getRecipientLabel(index: number): string {
        switch (this.getMethod(index)) {
            case 'sms':
                return 'Mobile Number';

            case 'whatsapp':
                return 'WhatsApp Number';

            case 'email':
                return 'Email Address';

            default:
                return 'Recipient';
        }
    }

    getCountry(index: number): Country | undefined {
        const countryId = this.shares.at(index)
            .get('countryId')?.value;

        return this.countryList.find(
            country => country.CountryID == countryId
        );
    }

    getCountryCode(index: number): string {
        return this.getCountry(index)?.CountryCode || '';
    }

    getPhoneMaxLength(index: number): number {
        return this.getCountry(index)?.MaxLength || 15;
    }

    getPhoneLengthText(index: number): string {
        const country = this.getCountry(index);

        if (!country) {
            return 'valid length';
        }

        if (country.MinLength === country.MaxLength) {
            return `${country.MinLength} digits`;
        }

        return `${country.MinLength}-${country.MaxLength} digits`;
    }

    validateRow(index: number): boolean {
        const row = this.shares.at(index);

        const method = this.getMethod(index);

        const recipient = this.getRecipient(index);

        if (!recipient) {
            return false;
        }

        if (method === 'sms' || method === 'whatsapp') {
            const country = this.getCountry(index);

            if (!country) {
                return false;
            }

            return (
                /^[0-9]+$/.test(recipient) &&
                recipient.length >= country.MinLength &&
                recipient.length <= country.MaxLength
            );
        }

        if (method === 'email') {
            return row.get('email')?.valid ?? false;
        }

        return false;
    }

    showPhoneError(index: number): boolean {
        const row = this.shares.at(index);

        const phone = row.get('phone');

        const country = row.get('countryId');

        const hasInput = !!phone?.value;

        const touched =
            !!phone?.touched ||
            !!country?.touched;

        return (
            touched &&
            (
                !country?.value ||
                !this.validateRow(index)
            ) &&
            hasInput
        );
    }

    isFormValid(): boolean {
        if (!this.item() || this.shares.length === 0) {
            return false;
        }

        for (let i = 0; i < this.shares.length; i++) {
            if (!this.validateRow(i)) {
                return false;
            }
        }

        return true;
    }

    sendItem(): void {
        this.errorMessage = '';

        const item = this.item();
        if (!item) {
            this.errorMessage = 'No item selected for sharing.';
            return;
        }

        for (let i = 0; i < this.shares.length; i++) {
            const row = this.shares.at(i);

            row.markAllAsTouched();

            if (this.isPhoneMethod(i) && !row.get('countryId')?.value) {
                this.errorMessage =
                    `Please select a country for recipient ${i + 1}.`;
                return;
            }

            if (!this.getRecipient(i)) {
                this.errorMessage =
                    `Please enter recipient ${i + 1}.`;
                return;
            }

            if (!this.validateRow(i)) {
                this.errorMessage =
                    `Please enter a valid recipient in row ${i + 1}.`;
                return;
            }
        }

        for (let i = 0; i < this.shares.length; i++) {
            const method = this.getMethod(i);

            const recipient = this.getRecipient(i);

            const request: ShareRequest = {
                method,
                recipient:
                    this.isPhoneMethod(i)
                        ? `${this.getCountryCode(i)}${recipient}`
                        : recipient,
                subject: this.shareForm.get('subject')?.value?.trim(),
                message: this.shareForm.get('message')?.value?.trim(),
                item: item
            };

            this.send.emit(request);
        }
    }

    // ---------- template helpers ----------

    /** Icon for the document preview, based on the item type */
    get itemIcon(): string {
        switch (this.item()?.type) {
            case 'Lab Result':
                return 'science';

            case 'Prescription':
                return 'medication';

            default:
                return 'description';
        }
    }

    /** Colour theme for the document preview: lab | rx | doc */
    get itemKind(): 'lab' | 'rx' | 'doc' {
        switch (this.item()?.type) {
            case 'Lab Result':
                return 'lab';

            case 'Prescription':
                return 'rx';

            default:
                return 'doc';
        }
    }

    get messageLength(): number {
        return String(this.shareForm.get('message')?.value || '').length;
    }

    get sendLabel(): string {
        return this.shares.length > 1
            ? `Send to ${this.shares.length} recipients`
            : 'Send';
    }

    showEmailError(index: number): boolean {
        const email = this.shares.at(index).get('email');

        return !!(email?.touched && email?.invalid && email?.value);
    }

    hasRowError(index: number): boolean {
        return this.isPhoneMethod(index)
            ? this.showPhoneError(index)
            : this.showEmailError(index);
    }

    getMethodName(method: ShareMethod): string {
        switch (method) {
            case 'sms':
                return 'SMS';

            case 'email':
                return 'Email';

            case 'whatsapp':
                return 'WhatsApp';

            default:
                return '';
        }
    }

    getMethodDescription(method: ShareMethod): string {
        switch (method) {
            case 'sms':
                return 'Send via SMS';

            case 'email':
                return 'Send via Email';

            case 'whatsapp':
                return 'Send via WhatsApp';

            default:
                return '';
        }
    }
}