import { Component, EventEmitter, Output, input } from '@angular/core';
import { AppTab } from './tabs.service';
import { GhoIcon } from '../core/controls/ui/icon';

@Component({
  selector: 'app-tab-bar',
  standalone: true,
  imports: [GhoIcon],
  template: `
    <nav class="tabs" aria-label="Open pages">
      @for (tab of tabs(); track tab.id) {
        <div class="tab" [class.active]="tab.id === activeId()">
          <button type="button" class="tab-open" [title]="tab.label" [attr.aria-current]="tab.id === activeId() ? 'page' : null" (click)="tabClick.emit(tab)">
            @if (tab.icon) { <gho-icon>{{ tab.icon }}</gho-icon> }
            <span>{{ tab.label }}</span>
          </button>
          @if (tab.closable !== false) {
            <button type="button" class="tab-close" [attr.aria-label]="'Close ' + tab.label" (click)="tabClose.emit(tab)"><gho-icon>close</gho-icon></button>
          }
        </div>
      } @empty {
        <div class="none">No pages open. Select an item from the menu.</div>
      }
    </nav>
  `,
  styles: [`
    :host { display: block; flex: none; min-width: 0; }
    .tabs { display: flex; align-items: flex-end; gap: 2px; min-height: 44px; padding: 4px 8px 0; box-sizing: border-box; border-bottom: 1px solid var(--prx-border); overflow-x: auto; }
    .tab { display: flex; align-items: center; flex: none; max-width: 240px; height: 40px; box-sizing: border-box; border: 1px solid transparent; border-bottom: 0; border-radius: 8px 8px 0 0; background: var(--prx-blue-050); color: var(--prx-muted); }
    .tab:hover { background: var(--prx-blue-100); }
    .tab.active { border-color: var(--prx-border); background: #fff; color: var(--prx-blue-900); box-shadow: inset 0 3px 0 var(--prx-blue-600); }
    .tab-open { display: flex; align-items: center; gap: 8px; min-width: 0; height: 100%; padding: 0 12px; border: 0; background: none; color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
    .tab.active .tab-open { font-weight: 600; }
    .tab-open span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tab-open gho-icon { flex: none; font-size: 16px; color: var(--prx-blue-600); }
    .tab-close { display: grid; place-items: center; flex: none; width: 32px; height: 32px; margin: 0 4px 0 -6px; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
    .tab-close:hover { background: rgba(0, 59, 115, .1); }
    .tab-close gho-icon { font-size: 16px; }
    button:focus-visible { outline: 2px solid var(--prx-blue-600); outline-offset: -2px; border-radius: 6px; }
    .none { align-self: center; padding: 6px 12px; font-size: 13px; color: var(--prx-muted); }
  `]
})
export class TabBarComponent {
  readonly tabs = input<AppTab[]>([]);
  readonly activeId = input<string | null>(null);

  @Output() tabClick = new EventEmitter<AppTab>();
  @Output() tabClose = new EventEmitter<AppTab>();
}
