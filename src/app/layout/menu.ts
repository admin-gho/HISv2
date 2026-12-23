import { ChangeDetectorRef, Component, computed, effect, EventEmitter, inject, input, Output, signal, untracked } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { tags } from '../model/ghomodel';
import { GHOService } from '../services/ghosrvs';
import { AuthService } from '../core/auth/auth.service';
import { GhoIcon } from '../core/controls/ui/icon';

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [GhoIcon],
  host: {
    '[class.rail]': 'rail()', '[class.collapsed]': 'collapsed()',
    '(mouseenter)': 'expanded.set(true)', '(mouseleave)': 'expanded.set(false)',
    '(focusin)': 'onFocus($event)', '(focusout)': 'onBlur($event)', '(keydown.escape)': 'expanded.set(false)',
  },
  template: `
    <nav aria-label="Main">
      @if (loading()) {
        <p class="note" role="status">Loading menu…</p>
      } @else if (failed()) {
        <div class="note" role="alert">The menu could not be loaded. <button type="button" class="gho-btn gho-btn-outline" (click)="get()">Try again</button></div>
      }
      <ul>
        @for (item of mnu; track item['label']) {
          <li>
            <button type="button" class="item" [class.active]="isActive(item)" [attr.aria-current]="activeLabel() === item['label'] ? 'page' : null"
              [attr.aria-expanded]="item.children ? openLabels().has(item['label']) : null" (click)="onItemClick(item)">
              <gho-icon>{{ item['icon'] }}</gho-icon>
              <span>{{ item['label'] }}</span>
              @if (item.children) { <gho-icon class="chevron">{{ openLabels().has(item['label']) ? 'expand_less' : 'expand_more' }}</gho-icon> }
            </button>
            @if (item.children && openLabels().has(item['label']) && !collapsed()) {
              <ul>
                @for (child of item.children; track child['label']) {
                  <li>
                    <button type="button" class="item child" [class.active]="activeLabel() === child['label']"
                      [attr.aria-current]="activeLabel() === child['label'] ? 'page' : null" (click)="selectChild(child)">{{ child['label'] }}</button>
                  </li>
                }
              </ul>
            }
          </li>
        }
      </ul>
    </nav>
  `,
  styles: [`
    :host { display: block; }
    ul { list-style: none; margin: 0; padding: 0; }
    nav > ul { padding: 8px; }
    .item { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; box-sizing: border-box; padding: 8px 12px; border: 0; border-radius: 8px; background: none; color: var(--prx-text); font: inherit; font-size: 14px; line-height: 1.3; text-align: left; cursor: pointer; }
    .item span { flex: 1; min-width: 0; }
    .item gho-icon { flex: none; font-size: 20px; color: var(--prx-blue-700); }
    .item:hover { background: var(--prx-blue-050); }
    .item.active { background: var(--prx-blue-100); color: var(--prx-blue-900); font-weight: 600; box-shadow: inset 4px 0 0 var(--prx-blue-600); }
    .item:focus-visible { outline: 2px solid var(--prx-blue-600); outline-offset: -2px; }
    .child { padding-left: 44px; }
    :host(.rail) { position: absolute; inset: 0 auto 0 0; box-sizing: border-box; width: 272px; overflow: hidden auto; background: #fff; border-right: 1px solid var(--prx-border); box-shadow: 8px 0 24px rgba(0, 59, 115, .16); transition: width .16s ease; }
    :host(.rail.collapsed) { width: 72px; box-shadow: none; scrollbar-width: none; }
    :host(.rail) nav { width: 271px; }
    :host(.rail.collapsed) nav { width: 71px; overflow: hidden; }
    :host(.rail) .item { min-height: 56px; padding: 8px 14px; gap: 22px; }
    :host(.rail) .item gho-icon:first-child { font-size: 28px; }
    :host(.rail) .child { min-height: 44px; padding-left: 64px; }
    :host(.rail.collapsed) .item { overflow: hidden; justify-content: flex-start; }
    :host(.rail.collapsed) .item span, :host(.rail.collapsed) .chevron { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @media (prefers-reduced-motion: reduce) { :host(.rail) { transition: none; } }
    .note { margin: 0; padding: 16px 20px; font-size: 14px; color: var(--prx-muted); }
    .note button { display: block; margin-top: 10px; }
  `]
})
export class SideMenuComponent {
  @Output() menuclicked = new EventEmitter<any>();
  /** Path of the open tab: the matching item is highlighted (and its group opened). */
  activePath = input<string>('');
  /** Large icons only; the text shows on mouse over or keyboard focus. */
  rail = input(false);
  readonly expanded = signal(false);
  readonly collapsed = computed(() => this.rail() && !this.expanded());

  onFocus(e: FocusEvent) { if ((e.target as HTMLElement).matches(':focus-visible')) this.expanded.set(true); }
  onBlur(e: FocusEvent) {
    const host = e.currentTarget as HTMLElement;
    if (!host.contains(e.relatedTarget as Node | null) && !host.matches(':hover')) this.expanded.set(false);
  }
  /** The item itself is open, or (icons only) one of the items in its closed group. */
  isActive(item: any): boolean {
    return this.activeLabel() === item.label || (this.collapsed() && !!item.children?.some((c: any) => c.label === this.activeLabel()));
  }

  readonly loading = signal(false);
  readonly failed = signal(false);
  openLabels = signal<Set<string>>(new Set());
  activeLabel = signal<string | null>(null);
  srv = inject(GHOService);
  tv: tags[] = [];
  mnu: any[] = [];
  auth = inject(AuthService);
 
  private requestId = 0;

constructor(private cdr: ChangeDetectorRef) {
  effect(() => {
    const loggedIn = this.auth.isLoggedIn();

    if (!loggedIn) {
      this.requestId++;
      this.mnu = [];
      this.loading.set(false);
      this.openLabels.set(new Set());
      this.activeLabel.set(null);
      this.cdr.detectChanges();
      return;
    }

    untracked(() => this.get());
  });

  // highlight the item of the open tab (tab clicks, links inside pages, back / forward)
  effect(() => {
    const path = this.norm(this.activePath());
    untracked(() => this.highlight(path));
  });
}

  private norm(p: unknown): string {
    return String(p ?? '').split('?')[0].replace(/^\/+|\/+$/g, '');
  }

  private highlight(path: string): void {
    if (!path) { this.activeLabel.set(null); return; }
    for (const item of this.mnu ?? []) {
      if (this.norm(item?.path) === path) { this.activeLabel.set(item.label); return; }
      const child = (item?.children ?? []).find((c: any) => this.norm(c?.path) === path);
      if (child) {
        this.activeLabel.set(child.label);
        if (!this.openLabels().has(item.label)) this.openLabels.set(new Set([...this.openLabels(), item.label]));
        return;
      }
    }
    this.activeLabel.set(null);
  }

  get() {
    const currentRequest = ++this.requestId;

    this.mnu = [];
    this.failed.set(false);
    this.openLabels.set(new Set());
    this.activeLabel.set(null);

    this.tv = [{ T: 'c10', V: '98' }];
    this.loading.set(true);

    this.srv.getdata('dwops', this.tv).pipe(
      catchError((err) => {
        if (currentRequest === this.requestId) {
          this.srv.openDialog(
            'Navigation',
            'e',
            err?.message ?? 'Failed to load app navigation.'
          );
        }

        return throwError(() => err);
      })
    ).subscribe({
      next: (r) => {
        if (currentRequest !== this.requestId) return;
        this.loading.set(false);

        try {
          this.mnu = JSON.parse(r?.Data?.[1]?.[0]?.nav || '[]');
        } catch {
          this.mnu = [];
        }
        this.highlight(this.norm(this.activePath()));
        this.cdr.detectChanges();
      },
      error: () => {
        if (currentRequest !== this.requestId) return;

        this.loading.set(false);
        this.failed.set(true);
        this.mnu = [];
        this.cdr.detectChanges();
      }
    });
  }

  onItemClick(v: any): void {
    if (v.children) {
      const next = new Set(this.openLabels());

      if (next.has(v.label)) {
        next.delete(v.label);
      } else {
        next.add(v.label);
      }

      this.openLabels.set(next);
    } else {
      this.activeLabel.set(v.label);
      this.expanded.set(false);          // icon strip: hide the text until the mouse comes back
      this.menuclicked.emit(v);
    }
  }

  selectChild(v: any): void {
    this.activeLabel.set(v.label);
    this.expanded.set(false);          // icon strip: hide the text until the mouse comes back
    this.menuclicked.emit(v);
  }
}
