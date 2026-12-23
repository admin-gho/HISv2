import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
import { GHOService } from '../../../services/ghosrvs';
import { tags } from '../../../model/ghomodel';
import { GhoDialogRef, GHO_DIALOG_DATA } from '../ui/dialog';

@Component({
  selector: 'app-add-note-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    GhoIcon,
    GhoSpinner
  ],
  host: { '(document:keydown.escape)': 'closeDialog()' },
  templateUrl: './add-note-dialog.html',
  styleUrl: './add-note-dialog.scss',
})
export class AddNoteDialog {

  private srv = inject(GHOService);
  private dialogRef = inject(GhoDialogRef<AddNoteDialog>);

  data = inject<{
    patientName: string;
    patientMrn: string;
  }>(GHO_DIALOG_DATA);
  noteDraft = {
    noteType: 'Clinical',
    note: ''
  };
  isSavingNote = false;
  readonly noteTypes = [
    { v: 'Clinical', icon: 'medical_services' },
    { v: 'Follow-up', icon: 'event_repeat' },
    { v: 'General', icon: 'notes' },
    { v: 'Other', icon: 'more_horiz' },
  ];
  closeDialog(): void {
    if (this.isSavingNote) return;
    this.dialogRef.close(false);
  }

  saveDialog(): void {
    if (this.isSavingNote) return;
    const note = String(this.noteDraft.note ?? '').trim();
    const noteType = String(this.noteDraft.noteType ?? '').trim();
    if (!noteType) {
      this.srv.openDialog('Patient Notes', 'e', 'Please select note type');
      return;
    }
    if (!note) {
      this.srv.openDialog('Patient Notes', 'e', 'Please enter a note');
      return;
    }
    const patientId = String(this.data.patientMrn ?? '').trim();
    if (!patientId || patientId === '0') {
      this.srv.openDialog('Patient Notes', 'e', 'Invalid patient information');
      return;
    }

    this.isSavingNote = true;

    const tv: tags[] = [
      { T: 'dk1', V: patientId },
      { T: 'dk2', V: noteType },
      { T: 'c1', V: note },
      { T: 'c10', V: '1' }
    ];
    this.srv.getdata('patientnotes', tv).subscribe({
      next: (r: any) => {
        this.isSavingNote = false;
        if (r?.Status !== 1) {
          this.srv.openDialog(
            'Patient Notes',
            'e',
            r?.Info || r?.ReturnMsg || 'Unable to save patient note'
          );
          return;
        }
        this.srv.openDialog(
          'Patient Notes',
          's',
          'Patient note saved successfully'
        );
        this.dialogRef.close(true);
      },
      error: (err: any) => {
        this.isSavingNote = false;
        console.error('Patient note save error:', err);
        this.srv.openDialog(
          'Patient Notes',
          'e',
          'Unable to save patient note'
        );
      }
    });
  }
}
