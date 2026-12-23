import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

@Component({
  selector: 'gho-clinical-note-card',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './clinical-note-card.html',
  styleUrl: './clinical-note-card.css'
})
export class GHOClinicalNoteCard {

  @Input() title: string = '';

  @Input() data: string = '';

  @Input() showActions: boolean = true;

  @Output() addClick = new EventEmitter<void>();
  @Output() editClick = new EventEmitter<void>();


  add() {
    this.addClick.emit();
  }

  edit() {
    this.editClick.emit();
  }

}