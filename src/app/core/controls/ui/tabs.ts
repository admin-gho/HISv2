import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, computed, contentChild, contentChildren, Directive, effect, ElementRef, inject,
  input, linkedSignal, output, TemplateRef, viewChild, ViewEncapsulation, booleanAttribute,
} from '@angular/core';

/** Rich tab caption: <ng-template ghoTabLabel><gho-icon>search</gho-icon>Search</ng-template> */
@Directive({ selector: 'ng-template[ghoTabLabel]' })
export class GhoTabLabel { readonly tpl = inject<TemplateRef<unknown>>(TemplateRef); }

/** Lazy tab content: created when the tab opens and destroyed when it closes. */
@Directive({ selector: 'ng-template[ghoTabContent]' })
export class GhoTabContent { readonly tpl = inject<TemplateRef<unknown>>(TemplateRef); }

/** One tab. Plain content is created with the page and kept while hidden; use ghoTabContent for lazy content. */
@Component({
  selector: 'gho-tab',
  template: '<ng-template #body><ng-content /></ng-template>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { hidden: '' },
})
export class GhoTab {
  readonly label = input('');
  readonly disabled = input(false, { transform: booleanAttribute });
  private readonly body = viewChild.required<TemplateRef<unknown>>('body');
  private readonly lazy = contentChild(GhoTabContent, { descendants: false });
  readonly caption = contentChild(GhoTabLabel, { descendants: false });
  readonly content = computed(() => this.lazy()?.tpl ?? this.body());
}

let nextId = 0;

/**
 * Accessible tabs on native buttons:
 *   <gho-tabs [(selectedIndex)]="idx"><gho-tab label="Orders">…</gho-tab></gho-tabs>
 * selectedIndexChange fires after any change of the open tab (click, keyboard or code), never on first render.
 */
@Component({
  selector: 'gho-tabs',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'gho-tabs' },
  template: `
    <div class="gho-tabs-list" role="tablist" (keydown)="key($event)">
      @for (t of tabs(); track t; let i = $index) {
        <button type="button" role="tab" class="gho-tab" [id]="id + '-t' + i" [class.active]="i === active()"
          [attr.aria-selected]="i === active()" [attr.aria-controls]="i === active() ? id + '-p' : null"
          [disabled]="t.disabled()" [tabIndex]="i === active() ? 0 : -1" (click)="selected.set(i)">
          <span class="gho-tab-label">
            @if (t.caption(); as c) { <ng-container [ngTemplateOutlet]="c.tpl" /> } @else { {{ t.label() }} }
          </span>
        </button>
      }
    </div>
    <div class="gho-tabs-body">
      @if (tabs()[active()]; as t) {
        <div class="gho-tab-panel" role="tabpanel" [id]="id + '-p'" [attr.aria-labelledby]="id + '-t' + active()">
          <ng-container [ngTemplateOutlet]="t.content()" />
        </div>
      }
    </div>
  `,
})
export class GhoTabs {
  readonly selectedIndex = input<number | null>(0);
  readonly selectedIndexChange = output<number>();

  readonly tabs = contentChildren(GhoTab);
  readonly id = `gho-tabs-${nextId++}`;
  readonly selected = linkedSignal(() => this.selectedIndex() ?? 0);
  readonly active = computed(() => Math.min(Math.max(0, this.selected()), Math.max(0, this.tabs().length - 1)));

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private last = -1;

  constructor() {
    effect(() => {
      const now = this.active();
      if (!this.tabs().length || now === this.last) return;
      const first = this.last < 0;
      this.last = now;
      // after this change-detection pass, so the parent may update plain fields
      if (!first) Promise.resolve().then(() => this.selectedIndexChange.emit(now));
    });
  }

  key(e: KeyboardEvent) {
    const list = this.tabs(), n = list.length;
    const step = ({ ArrowRight: 1, ArrowLeft: -1, Home: 1, End: -1 } as Record<string, number>)[e.key];
    const inList = (e.target as HTMLElement).closest('[role=tab]')?.parentElement === e.currentTarget;
    if (!step || !n || !inList) return;
    e.preventDefault();
    let i = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (this.active() + step + n) % n;
    for (let c = 0; c < n && list[i].disabled(); c++) i = (i + step + n) % n;
    if (list[i].disabled()) return;
    this.selected.set(i);
    (this.host.querySelector(`#${this.id}-t${i}`) as HTMLElement | null)?.focus();
  }
}

/** Everything a template with tabs needs. */
export const GHO_TABS = [GhoTabs, GhoTab, GhoTabLabel, GhoTabContent] as const;
