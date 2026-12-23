import {
  Component,
  EventEmitter,
  Output,
  input, model
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../../core/controls/ui/icon';

@Component({
  selector: 'app-add-remarks',
  standalone: true,
  imports: [FormsModule, GhoIcon],
  templateUrl: './add-remarks.html',
  styleUrl: './add-remarks.scss'
})
export class AddRemarks {

  readonly remark = model<string>('');

  @Output() save = new EventEmitter<string>();

  @Output() cancel = new EventEmitter<void>();

  onSave(): void {
    const value = this.remark().trim();

    if (!value) {
      return;
    }

    this.save.emit(value);
  }

  onCancel(): void {
    this.cancel.emit();
  }
}