import { Component, computed, inject, input } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { GhoIcon } from '../core/controls/ui/icon';

@Component({
  standalone: true,
  selector: 'prx-module-page',
  imports: [GhoIcon],
  template: `<section class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">
          Access Denied 
        </h1>
        <p class="page-subtitle">
         
        </p>
      </div>
       </div>
    `,
  styles: [
    `
      .content {
        margin-top: 20px;
        padding: 24px;
      }
      .content gho-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        color: var(--prx-blue-600);
      }
      h2 {
        color: var(--prx-blue-900);
      }
      code {
        background: var(--prx-blue-100);
        padding: 4px 8px;
        border-radius: 6px;
      }
    `,
  ],
})
export class ModulePageComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  moduleName = input<string>(this.router.url.replace('/', ''), { alias: 'module' });

  readonly item = computed(() => {
  });
}
