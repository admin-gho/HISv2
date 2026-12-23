import {
  booleanAttribute, ChangeDetectionStrategy, Component, effect, ElementRef, input, model, OnDestroy, untracked, viewChild,
} from '@angular/core';
import { controlsIn, restoreFocus, trapTab } from './modal';

/**
 * Panel attached to a control, drawn in the browser's top layer (never clipped, always above the page):
 *   <button #btn (click)="open.set(!open())">Pick</button>
 *   <gho-pop [anchor]="btn" [(open)]="open"> … </gho-pop>
 * Esc and a press outside close it. A press on the anchor is left to the anchor's own handler.
 * Add `modal` when the panel holds controls (a calendar): focus moves in, stays in, and returns to the anchor.
 * The panel is moved to <body> while open, so clicks in it never reach a <label> or a clickable row around it.
 */
@Component({
  selector: 'gho-pop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #panel popover="manual" class="pop">@if (open()) { <ng-content /> }</div>`,
  styles: [`
    :host { display: contents; }
    .pop { position: fixed; inset: auto; margin: 0; padding: 0; border: 0; background: transparent; color: inherit; overflow: visible; max-width: calc(100vw - 16px); }
  `],
})
export class GhoPop implements OnDestroy {
  readonly anchor = input.required<HTMLElement>();
  readonly open = model(false);
  readonly offset = input(4);
  readonly align = input<'start' | 'end'>('start');
  /** Make the panel at least this wide; 'anchor' = as wide as the anchor. */
  readonly width = input<number | 'anchor' | null>(null);
  readonly modal = input(false, { transform: booleanAttribute });

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private listening = false;
  private resize?: ResizeObserver;

  constructor() {
    effect(() => {
      const open = this.open(), el = this.panel().nativeElement;
      untracked(() => (open ? this.show(el) : this.hide(el)));
    });
  }
  ngOnDestroy() { this.stop(); this.panel().nativeElement.remove(); }

  private show(el: HTMLElement) {
    if (el.matches(':popover-open')) return;
    if (el.parentElement !== document.body) document.body.appendChild(el);
    el.showPopover();
    this.place();
    // the content is rendered right after this effect
    if (this.modal()) setTimeout(() => (el.querySelector<HTMLElement>('[aria-pressed=true], [data-day][tabindex="0"]') ?? controlsIn(el)[0])?.focus());
    this.listening = true;
    addEventListener('pointerdown', this.outside, true);
    addEventListener('keydown', this.esc, true);
    addEventListener('scroll', this.place, true);
    addEventListener('resize', this.place);
    this.resize = new ResizeObserver(() => this.place());
    this.resize.observe(el);
  }
  private hide(el: HTMLElement) {
    this.stop();
    if (!el.matches(':popover-open')) return;
    if (this.modal()) restoreFocus(this.anchor(), el);
    el.hidePopover();
  }
  private stop() {
    if (!this.listening) return;
    this.listening = false;
    removeEventListener('pointerdown', this.outside, true);
    removeEventListener('keydown', this.esc, true);
    removeEventListener('scroll', this.place, true);
    removeEventListener('resize', this.place);
    this.resize?.disconnect();
  }

  private readonly place = () => {
    const el = this.panel().nativeElement, r = this.anchor().getBoundingClientRect(), gap = this.offset(), w0 = this.width();
    if (w0) el.style.width = `${Math.min(w0 === 'anchor' ? r.width : w0, innerWidth - 16)}px`;
    const w = el.offsetWidth, h = el.offsetHeight;
    const left = this.align() === 'end' ? r.right - w : r.left;
    const below = r.bottom + gap + h <= innerHeight || r.top < innerHeight - r.bottom;
    el.style.left = `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`;
    el.style.top = `${Math.max(8, below ? Math.min(r.bottom + gap, innerHeight - h - 8) : r.top - gap - h)}px`;
  };
  private readonly outside = (e: Event) => {
    const path = e.composedPath();
    if (!path.includes(this.panel().nativeElement) && !path.includes(this.anchor())) this.open.set(false);
  };
  private readonly esc = (e: KeyboardEvent) => {
    const el = this.panel().nativeElement;
    if (e.key === 'Tab' && this.modal() && el.contains(e.target as Node)) { trapTab(e, el); return; }
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    const inside = el.contains(document.activeElement);
    this.open.set(false);
    if (inside) this.anchor().focus();
  };
}
