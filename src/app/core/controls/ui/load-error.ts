import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { GhoIcon } from './icon';

/** Shown in place of a list that could not be loaded, so it is never mistaken for an empty one. */
@Component({
  selector: 'gho-load-error',
  imports: [GhoIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="box" role="alert">
      <gho-icon>cloud_off</gho-icon>
      <div><strong>Could not load {{ what() }}</strong><span>{{ detail() || 'Check the connection and try again.' }}</span></div>
      <button type="button" class="gho-btn gho-btn-outline" (click)="retry.emit()">Try again</button>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .box { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 12px; padding: 14px 16px; border: 1px solid #f0b8b3; border-radius: 10px; background: #fef3f2; color: #7a271a; font-size: 14px; }
    .box div { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
    strong, span { display: block; }
    gho-icon { font-size: 24px; }
  `],
})
export class GhoLoadError {
  /** e.g. "invoices" */
  readonly what = input.required<string>();
  readonly detail = input('');
  readonly retry = output<void>();
}
