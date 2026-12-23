import { ChangeDetectorRef, Component, inject, viewChild } from '@angular/core';
import { GHODataWindow } from '../../../core/controls/datawindow/datawindow';
import { GHODataTable } from '../../../core/controls/table/table';
import { FileUpload } from '../../../core/controls/file-upload/file-upload';
import { GhoIcon } from '../../../core/controls/ui/icon';

@Component({
  standalone: true,
  selector: 'app-advertisements',
  imports: [GhoIcon, GHODataWindow, GHODataTable, FileUpload],
  templateUrl: `./advertisements.html`,
})
export class Advertisements {
  private cdr = inject(ChangeDetectorRef);

  tenantId: string = '2';
  isLeave: boolean = false;
  edittitle: string = '';
  activeEditTag: string = '';
  currentAdKey: string | null = null;

  adhandle: number = 0;

  leaveedit = viewChild<GHODataWindow>('leaveedit');

  openAdEdit(k: any): void {
    const key = k == null || k === 'xx' ? 'xx' : k.toString();
    const title = key === 'xx' ? 'Add Advertisement' : 'Edit Advertisement';

    this.activeEditTag = 'tenantad';
    this.currentAdKey = key !== 'xx' ? key : null;

    this.leaveedit()?.retrievedata('tenantad', title, key, this.tenantId);
    this.edittitle = title;
    this.isLeave = true;
    this.cdr.detectChanges();
  }

  onSaveSuccess(d: any): void {
    if (d && d[1] === 'tenantad') {
      this.adhandle = Math.random();
      if (d[0]) {
        this.currentAdKey = d[0].toString();
      }
      this.cdr.detectChanges();
    }
  }

  onAdFileUploadCompleted(success: boolean): void {
    if (success) {
      this.adhandle = Math.random();
    }
  }

  closeBlade(): void {
    this.isLeave = false;
    this.activeEditTag = '';
    this.currentAdKey = null;
  }
}