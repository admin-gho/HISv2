import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GhoIcon } from '../../../../core/controls/ui/icon';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon],
  templateUrl: './chat.html',
  styleUrl: './chat.css'
})
export class ChatComponent {
  @Input() message: any = null;

  @Output() close = new EventEmitter<void>();

  replyText = '';

  closeChat(): void {
    this.close.emit();
  }
}
