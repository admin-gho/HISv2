import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { buildGhoScribeUrl } from './ghoscribe-url';
import { GhoDialogRef, GHO_DIALOG_DATA } from '../../core/controls/ui/dialog';

export type GhoScribeViewMode = 'modal' | 'sheet';

export interface GhoScribeViewerData {
  idAlt: string;
  mode: GhoScribeViewMode;
}

@Component({
  selector: 'app-ghoscribe-viewer',
  standalone: true,
  imports: [],
  templateUrl: './ghoscribe-viewer.component.html',
  styleUrl: './ghoscribe-viewer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GhoScribeViewerComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly dialogRef = inject(GhoDialogRef<GhoScribeViewerComponent>);
  readonly data = inject<GhoScribeViewerData>(GHO_DIALOG_DATA);

  // Only the IDAlt is dynamic. Construct the URL from a known, trusted domain.
  readonly url = buildGhoScribeUrl(this.data.idAlt);
  readonly safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.url);

  openInNewWindow(): void {
    // Directly invoked by the user, allowing browsers to open the popup.
    window.open(
      this.url,
      '_blank',
      'noopener,noreferrer,popup=yes,width=1280,height=850,resizable=yes,scrollbars=yes'
    );
  }

  close(): void {
    this.dialogRef.close();
  }
}
