import { Injectable, inject } from '@angular/core';
import {
  GhoScribeViewMode,
  GhoScribeViewerComponent,
  GhoScribeViewerData
} from './ghoscribe-viewer.component';
import { buildGhoScribeUrl } from './ghoscribe-url';
import { GhoDialog, GhoDialogRef } from '../../core/controls/ui/dialog';

@Injectable({ providedIn: 'root' })
export class GhoScribeLauncherService {
  private readonly dialog = inject(GhoDialog);

  /** Slide in from the right or show centered modal. */
  open(idAlt: string | number, mode: GhoScribeViewMode = 'sheet'):
    GhoDialogRef<GhoScribeViewerComponent> {
    const id = String(idAlt ?? '').trim();
    buildGhoScribeUrl(id); // Validate before opening the dialog.

    const isSheet = mode === 'sheet';
    const data: GhoScribeViewerData = { idAlt: id, mode };

    return this.dialog.open(GhoScribeViewerComponent, {
      data,
      panelClass: isSheet ? 'gho-side-sheet' : '',
      width: isSheet ? 'min(100vw, 1050px)' : 'min(96vw, 1280px)',
      height: isSheet ? '100dvh' : 'min(94dvh, 950px)',
      maxWidth: '100vw',
      maxHeight: '100dvh',
      autoFocus: false,
      ariaLabel: 'GHOScribe consultation'
    });
  }

  /** Real browser popup: works even if GHOScribe disallows iframe embedding. */
  openPopup(idAlt: string | number): void {
    const url = buildGhoScribeUrl(idAlt);
    window.open(
      url,
      '_blank',
      'noopener,noreferrer,popup=yes,width=1280,height=850,resizable=yes,scrollbars=yes'
    );
  }
}
