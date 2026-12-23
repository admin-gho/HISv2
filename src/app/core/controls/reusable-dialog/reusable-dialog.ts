import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GhoDialogRef, GHO_DIALOG_DATA } from '../ui/dialog';
import { BRAND_LOGO } from '../../brand';

export type DialogIconType =
  'info' | 'success' | 'warning' | 'error' | 'question';

export interface ReusableDialogData {
  title: string;
  message: string;
  /** The message is HTML (Angular removes anything unsafe). */
  html?: boolean;
  type: DialogIconType;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => Promise<boolean | void>;
}

const ICONS: Record<DialogIconType, string> = {
  info: 'info', success: 'check_circle', warning: 'warning', error: 'error', question: 'help',
};
let count = 0;

@Component({
  selector: 'app-reusable-dialog',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoSpinner],
  host: { '(keydown.escape)': 'cancel()', '(document:keydown.escape)': 'escapeOutside($event)' },
  templateUrl: './reusable-dialog.html',
  styleUrl: './reusable-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReusableDialogComponent {

  data = inject<ReusableDialogData>(GHO_DIALOG_DATA);

  private dialogRef = inject(GhoDialogRef<ReusableDialogComponent>);

  isLoading = signal(false);

  readonly logo = BRAND_LOGO;
  readonly uid = `message-box-${++count}`;
  readonly type: DialogIconType = this.data.type in ICONS ? this.data.type : 'info';
  /** Two buttons instead of one. */
  readonly isQuestion = this.type === 'question' || !!this.data.onConfirm;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly icons = ICONS;

  async confirm(): Promise<void> {

    if (this.isLoading()) return;

    this.isLoading.set(true);

    try {
      if (this.data.onConfirm) {
        const result = await this.data.onConfirm();

        if (result === false) {
          this.isLoading.set(false);
          return;
        }
      }

      this.dialogRef.close(true);

    } catch (error) {
      console.error('Dialog confirmation failed:', error);
      this.isLoading.set(false);
    }
  }

  /** Esc after a click beside the box: only the topmost box reacts. */
  escapeOutside(e: Event): void {
    if (e.defaultPrevented) return;
    const open = document.querySelectorAll('.gho-dialog-layer');
    if (open[open.length - 1]?.contains(this.host)) this.cancel();
  }

  cancel(): void {
    if (this.isLoading()) return;

    this.dialogRef.close(false);
  }
  close(): void {
    this.dialogRef.close();
}
}