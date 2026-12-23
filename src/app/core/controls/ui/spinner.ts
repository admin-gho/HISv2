import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Loading spinner, replaces <mat-spinner>:  <gho-spinner [diameter]="24" /> */
@Component({
  selector: 'gho-spinner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="sp" role="progressbar" aria-label="Loading" [style.width.px]="diameter()" [style.height.px]="diameter()"
    [style.border-width.px]="diameter() > 32 ? 4 : 3"></span>`,
  styles: [`
    :host { display: inline-flex; }
    .sp { box-sizing: border-box; border-radius: 50%; border-style: solid; border-color: #d1e9ff; border-top-color: var(--gho-primary, #1570ef);
      animation: sp .8s linear infinite; }
    @keyframes sp { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .sp { animation-duration: 2.4s; } }
  `],
})
export class GhoSpinner {
  diameter = input(28);
}
