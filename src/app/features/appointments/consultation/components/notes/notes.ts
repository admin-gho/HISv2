import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnChanges,
  Output,
  SimpleChanges,
  ElementRef,
  ViewChild,
  inject,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ghoresult, tags } from '../../../../../model/ghomodel';
import { GHOService } from '../../../../../services/ghosrvs';
import { GHOUtitity } from '../../../../../services/utilities';

@Component({
  selector: 'appt-notes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notes.html',
  styleUrls: ['./notes.css'],
})
export class AppointmentNotes implements OnChanges {
  constructor(private cdr: ChangeDetectorRef) {}

  srv = inject(GHOService);
  utl = inject(GHOUtitity);

  tv: tags[] = [];
  res: ghoresult = new ghoresult();

  readonly ds = input<Record<string, any>>({});
  readonly handle = input(0);
  readonly saveSuccessHandle = input(0);
  @Output() openedit = new EventEmitter<{ note: string; value: string }>();
  @ViewChild('noteTextarea') noteTextarea?: ElementRef<HTMLTextAreaElement>;

  editingNote = '';
  editdata = '';
  private originalNote = '';
  isnoteedit = false;
  edittitle = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['saveSuccessHandle'] &&
      !changes['saveSuccessHandle'].firstChange
    ) {
      this.editingNote = '';
      this.editdata = '';
      this.originalNote = '';
    }
  }

  edit(note: string): void {
    this.editingNote = note;
    this.originalNote = this.ds()?.[note] ?? '';
    this.editdata = this.originalNote;

    this.cdr.detectChanges();
    this.resizeTextarea();
  }

  autoResize(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  private resizeTextarea(): void {
    requestAnimationFrame(() => {
      const textarea = this.noteTextarea?.nativeElement;

      if (textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
      }
    });
  }

  cancelEdit(): void {
    this.editdata = this.originalNote;
    this.editingNote = '';
    this.originalNote = '';
  }

  saveNote(): void {
    if (!this.editingNote) return;

    this.openedit.emit({
      note: this.editingNote,
      value: this.editdata,
    });
  }

}