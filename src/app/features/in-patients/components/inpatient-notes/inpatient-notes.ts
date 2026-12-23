
import {
    ChangeDetectorRef,
    Component,
    Input,
    OnChanges,
    SimpleChanges,
    TemplateRef,
    ViewChild,
    ViewContainerRef,
    inject
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { catchError, finalize, of } from 'rxjs';

import { GHOService } from '../../../../services/ghosrvs';
import { GHODataTable } from '../../../../core/controls/table/table';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoSpinner } from '../../../../core/controls/ui/spinner';
import { GhoDateInput } from '../../../../core/controls/ui/date-input';
import { GhoDialog, GhoDialogRef } from '../../../../core/controls/ui/dialog';

@Component({
    selector: 'app-inpatient-notes',
    standalone: true,
    imports: [ReactiveFormsModule, GhoIcon, DatePipe, GhoSpinner, GHODataTable, GhoDateInput],
    templateUrl: './inpatient-notes.html',
    styleUrl: './inpatient-notes.css'
})
export class InpatientNotesComponent implements OnChanges {

    @Input() admissionID: string | number = '0';

    @ViewChild('viewNoteDialog') viewNoteDialog!: TemplateRef<any>;

    saving = false;
    updating = false;
    deletingNoteId: string | number | null = null;

    notes: any[] = [];
    loading = false;

    selectedNote: any = null;
    selectedEditNote: any = null;

    isEditMode = false;

    editForm: any;

    private readonly vcr = inject(ViewContainerRef);
    private noteRef: GhoDialogRef | null = null;

    constructor(
        private fb: FormBuilder,
        private srv: GHOService,
        private cdr: ChangeDetectorRef,
        private dialog: GhoDialog
    ) {
        this.editForm = this.fb.group({
            noteType: [0, Validators.required],
            createdAt: [new Date(), Validators.required],
            notes: ['', Validators.required]
        });
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['admissionID']) {
            this.getNotes();
        }
    }

    getNotes(): void {
        const id = String(this.admissionID ?? '').trim();

        if (!id || id === '0') {
            this.notes = [];
            this.loading = false;
            return;
        }

        this.loading = true;

        const tv = [
            { T: 'dk1', V: id },
            { T: 'c10', V: '2' }
        ];

        this.srv.getdata('inpatientAdmission', tv)
            .pipe(
                catchError(err => {
                    console.error('Unable to load inpatient notes:', err);
                    this.notes = [];
                    return of(null);
                }),
                finalize(() => {
                    this.loading = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                this.notes = r?.Status == 1
                    ? r.Data?.[0] ?? []
                    : [];

                this.cdr.detectChanges();
            });
    }

    openAddNote(): void {
        this.selectedEditNote = null;

        this.editForm.reset({
            noteType: 0,
            createdAt: new Date(),
            notes: ''
        });

        this.isEditMode = true;
    }

    viewNote(event: any): void {
        const noteId =
            typeof event === 'object' && event !== null
                ? event.ID ?? event.id ?? event.i
                : event;

        const note = this.notes.find(
            x => String(x.ID) === String(noteId)
        );

        if (!note) {
            console.error('Note not found for ID:', noteId);
            return;
        }

        this.selectedNote = note;

        this.noteRef = this.dialog.openTemplate(this.viewNoteDialog, this.vcr, {
            width: '600px',
            maxWidth: '95vw',
            maxHeight: '90vh',
            autoFocus: false,
            ariaLabel: 'Inpatient note'
        });
    }

    closeNoteDialog(): void {
        this.noteRef?.close();
        this.selectedNote = null;
    }

    editSelectedNote(): void {
        if (!this.selectedNote) return;

        const note = { ...this.selectedNote };

        this.closeNoteDialog();
        this.editNote(note);
    }

    editNote(note: any): void {
        this.selectedEditNote = { ...note };

        this.editForm.patchValue({
            noteType: note.NoteType === 'Summary' ? 1 : 0,

            createdAt: note.CreatedAt
                ? new Date(note.CreatedAt)
                : new Date(),

            notes: note.Notes ?? ''
        });

        this.isEditMode = true;
        this.cdr.detectChanges();
    }

    onSave(): void {
        if (this.editForm.invalid) {
            this.editForm.markAllAsTouched();
            return;
        }

        const id = String(this.admissionID ?? '').trim();

        if (!id || id === '0') {
            this.srv.openDialog(
                'Inpatient Notes',
                'e',
                'Invalid Admission ID.'
            );
            return;
        }

        const formValue = this.editForm.getRawValue();
        const notes = String(formValue.notes ?? '').trim();

        if (!notes) {
            this.editForm.controls.notes.setErrors({ required: true });
            this.editForm.controls.notes.markAsTouched();
            return;
        }

        const createdAt = this.formatNoteDate(formValue.createdAt);

        const tv = [
            { T: 'dk1', V: id },
            { T: 'c1', V: String(formValue.noteType) },
            { T: 'c2', V: notes },
            { T: 'c3', V: createdAt },
            { T: 'c10', V: '1' }
        ];

        this.saving = true;

        this.srv.getdata('inpatientAdmission', tv)
            .pipe(
                catchError(err => {
                    console.error('Unable to save inpatient note:', err);

                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        err?.message ?? 'Unable to save inpatient note.'
                    );

                    return of(null);
                }),
                finalize(() => {
                    this.saving = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (!r) return;

                if (r.Status == 1) {
                    this.srv.openDialog(
                        'Inpatient Notes',
                        's',
                        'Inpatient note saved successfully.'
                    );

                    this.closeEditSheet();
                    this.getNotes();
                } else {
                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        r.Info || 'Unable to save inpatient note.'
                    );
                }
            });
    }

    updateNote(): void {
        if (this.editForm.invalid) {
            this.editForm.markAllAsTouched();
            return;
        }

        if (!this.selectedEditNote?.ID) {
            this.srv.openDialog(
                'Inpatient Notes',
                'e',
                'Invalid Note ID.'
            );
            return;
        }

        const formValue = this.editForm.getRawValue();
        const notes = String(formValue.notes ?? '').trim();

        if (!notes) {
            this.editForm.controls.notes.setErrors({ required: true });
            this.editForm.controls.notes.markAsTouched();
            return;
        }

        const createdAt = this.formatNoteDate(formValue.createdAt);

        const tv = [
            { T: 'dk1', V: String(this.selectedEditNote.ID) },
            { T: 'c1', V: String(formValue.noteType) },
            { T: 'c2', V: notes },
            { T: 'c3', V: createdAt },
            { T: 'c10', V: '3' }
        ];

        this.updating = true;

        this.srv.getdata('inpatientAdmission', tv)
            .pipe(
                catchError(err => {
                    console.error('Unable to update inpatient note:', err);

                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        err?.message ?? 'Unable to update inpatient note.'
                    );

                    return of(null);
                }),
                finalize(() => {
                    this.updating = false;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (!r) return;

                if (r.Status == 1) {
                    this.srv.openDialog(
                        'Inpatient Notes',
                        's',
                        'Inpatient note updated successfully.'
                    );

                    this.closeEditSheet();
                    this.getNotes();
                } else {
                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        r.Info || 'Unable to update inpatient note.'
                    );
                }
            });
    }

    deleteNote(note: any): void {
        if (!note?.ID) {
            this.srv.openDialog(
                'Inpatient Notes',
                'e',
                'Invalid Note ID.'
            );
            return;
        }

        const tv = [
            { T: 'dk1', V: String(note.ID) },
            { T: 'c10', V: '4' }
        ];

        this.deletingNoteId = note.ID;

        this.srv.getdata('inpatientAdmission', tv)
            .pipe(
                catchError(err => {
                    console.error('Unable to delete inpatient note:', err);

                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        err?.message ?? 'Unable to delete inpatient note.'
                    );

                    return of(null);
                }),
                finalize(() => {
                    this.deletingNoteId = null;
                    this.cdr.detectChanges();
                })
            )
            .subscribe((r: any) => {
                if (!r) return;

                if (r.Status == 1) {
                    this.closeNoteDialog();

                    this.srv.openDialog(
                        'Inpatient Notes',
                        's',
                        'Inpatient note deleted successfully.'
                    );

                    this.getNotes();
                } else {
                    this.srv.openDialog(
                        'Inpatient Notes',
                        'e',
                        r.Info || 'Unable to delete inpatient note.'
                    );
                }
            });
    }

    isDeletingSelectedNote(): boolean {
        return this.deletingNoteId !== null &&
            String(this.deletingNoteId) === String(this.selectedNote?.ID);
    }

    closeEditSheet(): void {
        this.isEditMode = false;
        this.selectedEditNote = null;

        this.editForm.reset({
            noteType: 0,
            createdAt: new Date(),
            notes: ''
        });

        this.cdr.detectChanges();
    }

    private formatNoteDate(value: Date): string {
        const date = new Date(value);

        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T00:00:00`;
    }
}
