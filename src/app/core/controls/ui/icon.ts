import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Icon by name, replaces <mat-icon>:  <gho-icon>search</gho-icon>
 * Uses the Material Symbols / Material Icons font already loaded by the app (no Angular Material).
 * Size follows font-size; colour follows color.
 */
@Component({
  selector: 'gho-icon',
  standalone: true,
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', translate: 'no' },
  styles: [`
    :host {
      display: inline-block; flex: none; width: 1em; height: 1em; overflow: hidden;
      font-family: 'Material Symbols Outlined', 'Material Symbols Rounded', 'Material Icons';
      font-weight: normal; font-style: normal; font-size: 20px; line-height: 1; letter-spacing: normal;
      text-transform: none; white-space: nowrap; word-wrap: normal; direction: ltr; user-select: none;
      font-feature-settings: 'liga'; -webkit-font-smoothing: antialiased; vertical-align: middle;
    }
  `],
})
export class GhoIcon {}
