import { afterNextRender, Directive, ElementRef, inject, OnDestroy } from '@angular/core';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside a dialog: <div role="dialog" aria-modal="true" ghoModal>.
 * Focus starts on [data-autofocus] (else the first control) and goes back to the opener afterwards.
 * It never pulls focus back from a message dialog opened on top.
 */
@Directive({ selector: '[ghoModal]', host: { '(keydown.tab)': 'tab($event)', '(keydown.shift.tab)': 'tab($event)' } })
export class GhoModal implements OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly back = document.activeElement as HTMLElement | null;

  constructor() {
    afterNextRender(() => {
      if (this.el.contains(document.activeElement)) return;
      const first = this.el.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ?? this.controls()[0];
      if (!first) this.el.tabIndex = -1;
      (first ?? this.el).focus();
    });
  }
  ngOnDestroy() { restoreFocus(this.back, this.el); }

  tab(e: Event) { trapTab(e as KeyboardEvent, this.el); }
  private controls() { return controlsIn(this.el); }
}

export function controlsIn(el: HTMLElement): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.checkVisibility({ visibilityProperty: true }));
}

export function trapTab(e: KeyboardEvent, el: HTMLElement) {
  const list = controlsIn(el);
  if (!list.length) { e.preventDefault(); return; }
  const at = document.activeElement, edge = e.shiftKey ? list[0] : list[list.length - 1];
  if (at === edge || at === el || !el.contains(at)) { e.preventDefault(); (e.shiftKey ? list[list.length - 1] : list[0]).focus(); }
}

/** Give focus back to the opener, unless something else (e.g. a message dialog) already took it. */
export function restoreFocus(back: HTMLElement | null, closing: HTMLElement) {
  const at = document.activeElement;
  if (back?.isConnected && (!at || at === document.body || closing.contains(at))) queueMicrotask(() => back.focus());
}
