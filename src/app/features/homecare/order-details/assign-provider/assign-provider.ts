
import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import { GhoIcon } from '../../../../core/controls/ui/icon';

export interface Provider {
  id: string | number;
  name: string;
  image?: string | null;
}

@Component({
  selector: 'app-assign-provider',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './assign-provider.html',
  styleUrls: ['./assign-provider.scss']
})
export class AssignProvider {

  @Input() providers: Provider[] = [];

  @Input() selectedProviderId: string | number | null = null;

  @Output() providerSelected =
    new EventEmitter<Provider>();

  @Output() action =
    new EventEmitter<'assign' | 'decline'>();


  selectProvider(provider: Provider): void {

    this.selectedProviderId = provider.id;

    this.providerSelected.emit(provider);

  }


  onAssign(): void {
    const provider = this.providers.find(
      p => p.id === this.selectedProviderId
    );

    if (!provider) {
      return;
    }

    this.action.emit('assign');
  }

  onDecline(): void {
    this.action.emit('decline');
  }

  getInitials(name: string): string {

    if (!name) {
      return '';
    }

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part =>
        part.charAt(0).toUpperCase()
      )
      .join('');

  }

}

