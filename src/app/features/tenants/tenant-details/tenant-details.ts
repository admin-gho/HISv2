import {
  Component,
  inject,
  ChangeDetectorRef,
  OnChanges,
  SimpleChanges,
  viewChild,
  input
} from '@angular/core';

import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { Doctors } from '../doctors/doctor';


import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { FileUploadController } from '../../../services/file-upload.controller';

import { tags } from '../../../model/ghomodel';
import { catchError, finalize, throwError } from 'rxjs';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

@Component({
  selector: 'app-tenant-details',
  standalone: true,
  imports: [GHODataWindow, Doctors, GhoIcon, GhoLoadError],
  templateUrl: './tenant-details.html',
  styleUrls: ['../shared/gho-ui.css', './tenant-details.scss'],
})
export class TenantDetails implements OnChanges {

  readonly tenantId = input<string>('');
  /** Doctors section under the form (off on the single-tenant settings page). */
  readonly showDoctors = input<boolean>(true);
  readonly maxBanners = 3;

  srv = inject(GHOService);
  cdr = inject(ChangeDetectorRef);
  utl = inject(GHOUtitity);
  private fileUpload = inject(FileUploadController);

  tv: tags[] = [];
  tenantData: any = {};
  selectedTenantAltId: string = '';

  isUploading = false;
  /** Which picture is uploading: 'logo' | 'cover' | 'banner'. */
  uploadingSlot: string | null = null;
  /** Banner waiting for a second click to delete. */
  confirmDeleteId: string | number | null = null;
  deletingFileId: string | number | null = null;

  editoj = viewChild<GHODataWindow>('editoj');

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['tenantId'] && this.tenantId()) {
      this.tenantData = {};
      this.selectedTenantAltId = '';
      this.loadTenantData();
    }
  }

  onSaveSuccess(event: any): void {
    this.loadTenantData();
  }

  /** Why the hospital could not be loaded; '' = it worked. */
  loadError = '';

  loadTenantData(): void {
    const tenantId = this.tenantId();
    if (!tenantId) return;
    const id = tenantId;
    this.loadError = '';

    this.tv = [
      { T: 'dk1', V: tenantId },
      { T: 'c10', V: '11' }
    ];

    this.srv.getdata('Tenants', this.tv).pipe(
      catchError((err) => {
        if (id === this.tenantId()) this.loadError = 'Check the connection and try again.';
        this.cdr.markForCheck();
        this.srv.openDialog(
          'Tenant',
          'e',
          err?.message ?? 'Failed to load tenant data.'
        );
        return throwError(() => err);
      })
    ).subscribe((r: any) => {
      if (id !== this.tenantId()) return;          // another hospital was opened meanwhile
      if (r?.Status !== 1) this.loadError = r?.Info || 'The server did not return this hospital.';
      if (r?.Status === 1 && r?.Data?.[0]?.[0]) {
        const tenant = r.Data[0][0];

        this.selectedTenantAltId = tenant.TenantIDAlt || '';

        const banners = (r.Data[1] ?? [])
          .filter((item: any) => item?._url)
          .map((item: any) => ({
            url: item._url,
            fileID: item.fid
          }));

        this.tenantData = {
          ...tenant,
          logoUrl: tenant.Logo || '',
          coverImageUrl: tenant.CoverImage || '',
          banners
        };
      }

      this.cdr.detectChanges();
    });
  }

  async onLogoUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.uploadingSlot = 'logo';
    await this.uploadTenantImage(file, '30');
    input.value = '';
  }

  async onCoverUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.uploadingSlot = 'cover';
    await this.uploadTenantImage(file, '31');
    input.value = '';
  }

  async onBannerUpload(index: number, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.uploadingSlot = 'banner';
    await this.uploadTenantImage(file, '51');
    input.value = '';
  }

  /** First click asks to confirm, second click deletes. */
  askDelete(fileUploadID?: string | number): void {
    if (!fileUploadID) return;
    if (this.confirmDeleteId === fileUploadID) { this.confirmDeleteId = null; this.handleDelete(fileUploadID); return; }
    this.confirmDeleteId = fileUploadID;
    setTimeout(() => { if (this.confirmDeleteId === fileUploadID) { this.confirmDeleteId = null; this.cdr.detectChanges(); } }, 4000);
  }

  get tenantName(): string {
    const t = this.tenantData ?? {};
    return t['Name'] || t['TenantName'] || t['Tenant Name'] || t['HospitalName'] || t['name'] || '';
  }
  get tenantSub(): string {
    const t = this.tenantData ?? {};
    return [t['City'] || t['city'], t['Phone'] || t['phone'] || t['Contact'], t['Email'] || t['email']].filter(Boolean).join(' · ');
  }

  handleDelete(fileUploadID?: string | number): void {
    if (
      !fileUploadID ||
      !this.selectedTenantAltId ||
      this.deletingFileId !== null
    ) return;

    this.deletingFileId = fileUploadID;

    this.tv = [
      { T: 'dk1', V: this.selectedTenantAltId },
      { T: 'dk2', V: String(fileUploadID) },
      { T: 'c10', V: '3' }
    ];

    this.srv.getdata('fileupload', this.tv).pipe(
      catchError((err) => {
        this.srv.openDialog(
          'Delete Image',
          'e',
          err?.message ?? 'Failed to delete image.'
        );
        return throwError(() => err);
      }),
      finalize(() => {
        this.deletingFileId = null;
        this.cdr.detectChanges();
      })
    ).subscribe((r: any) => {
      if (r?.Status === 1) {
        this.srv.openDialog(
          'Delete Image',
          's',
          'Image deleted successfully.'
        );
        this.loadTenantData();
      } else {
        this.srv.openDialog(
          'Delete Image',
          'e',
          r?.Error || 'Failed to delete image.'
        );
      }
    });
  }

  private async uploadTenantImage(
    file: File,
    documentTypeId: string
  ): Promise<void> {

    if (!this.tenantId()) {
      this.srv.openDialog('File Upload', 'w', 'Tenant ID is missing.');
      return;
    }

    if (this.isUploading) return;

    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
      this.srv.openDialog('File Upload', 'w', 'Please choose a PNG, JPG or WebP image.');
      this.uploadingSlot = null;
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.srv.openDialog('File Upload', 'w', 'The image is larger than 5 MB. Please choose a smaller image.');
      this.uploadingSlot = null;
      return;
    }

    this.isUploading = true;

    try {
      const success = await this.fileUpload.upload(
        this.tenantId(),
        file,
        documentTypeId
      );

      if (success) {
        this.loadTenantData();
      }
    } catch (err: any) {
      this.srv.openDialog(
        'File Upload',
        'e',
        err?.message ?? 'Image upload failed.'
      );
    } finally {
      this.isUploading = false;
      this.uploadingSlot = null;
      this.cdr.detectChanges();
    }
  }
}
