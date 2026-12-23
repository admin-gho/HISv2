import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GhoDialog, GhoDialogRef } from '../ui/dialog';
import { ReusableDialogComponent, ReusableDialogData } from './reusable-dialog';

/** The app's message box: centred, logo at the top left, buttons that fit the kind of message. */
@Injectable({ providedIn: 'root' })
export class GhoMessageBox {
  private readonly dialog = inject(GhoDialog);
  /** Messages on screen now, by text. */
  private readonly open = new Map<string, GhoDialogRef<ReusableDialogComponent, boolean>>();

  /** A message with one button: OK, or Close for an error. The same text is not opened twice at the same time. */
  show(data: ReusableDialogData): GhoDialogRef<ReusableDialogComponent, boolean> {
    const same = data.type === 'question' ? undefined : this.open.get(data.message);
    if (same) return same;
    const ref = this.dialog.open<ReusableDialogComponent, ReusableDialogData, boolean>(ReusableDialogComponent, {
      data, bare: true, width: '480px', maxWidth: '100%', disableClose: data.type === 'question',
    });
    if (data.type !== 'question') {
      this.open.set(data.message, ref);
      ref.afterClosed().subscribe(() => this.open.delete(data.message));
    }
    return ref;
  }

  /** A question with two buttons; true only when the user confirms. */
  async confirm(title: string, message: string, confirmText = 'Yes', cancelText = 'No'): Promise<boolean> {
    return (await firstValueFrom(this.show({ title, message, type: 'question', confirmText, cancelText }).afterClosed())) === true;
  }
}
