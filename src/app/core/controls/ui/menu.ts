import { ChangeDetectionStrategy, Component, ElementRef, input, signal, viewChild, ViewEncapsulation } from '@angular/core';

/**
 * Drop-down menu on the browser's own popover (top layer, Esc and outside click close it, focus returns):
 *   <gho-menu label="More actions">
 *     <button trigger type="button" class="gho-btn">More</button>
 *     <button type="button" role="menuitem" class="gho-menu-item" (click)="print()">Print</button>
 *   </gho-menu>
 */
@Component({
  selector: 'gho-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'gho-menu' },
  template: `
    <span #anchor class="gho-menu-anchor" (click)="toggle()" (keydown.arrowdown)="show(); $event.preventDefault()">
      <ng-content select="[trigger]" />
    </span>
    <div #panel popover class="gho-menu-panel {{ panelClass() }}" role="menu" [attr.aria-label]="label()"
      (toggle)="toggled($event)" (click)="picked($event)" (keydown)="key($event)">
      <ng-content />
    </div>
  `,
})
export class GhoMenu {
  readonly label = input('Menu');
  readonly panelClass = input('');
  /** Panel edge lined up with the trigger. */
  readonly align = input<'start' | 'end'>('start');
  readonly isOpen = signal(false);

  private readonly anchor = viewChild.required<ElementRef<HTMLElement>>('anchor');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private wasOpen = false;

  private get button() { return this.anchor().nativeElement.querySelector<HTMLElement>('[trigger]'); }
  private get items() {
    return Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)'));
  }

  constructor() {
    // a press on the trigger light-dismisses an open popover first: remember it so the click does not reopen it
    addEventListener('pointerdown', this.remember, true);
  }
  ngAfterViewInit() { this.button?.setAttribute('aria-haspopup', 'menu'); this.button?.setAttribute('aria-expanded', 'false'); }
  ngOnDestroy() { removeEventListener('pointerdown', this.remember, true); this.panel().nativeElement.remove(); }
  private readonly remember = () => { this.wasOpen = this.isOpen(); };

  toggle() {
    const b = this.button as HTMLButtonElement | null;
    if (b?.disabled) return;
    if (this.isOpen() || this.wasOpen) { this.wasOpen = false; this.close(); } else this.show();
  }

  show() {
    const b = this.button, p = this.panel().nativeElement;
    if (!b || this.isOpen()) return;
    if (p.parentElement !== document.body) document.body.appendChild(p); // clicks never reach a row around the menu
    p.showPopover();
    const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, gap = 4;
    const left = this.align() === 'end' ? r.right - w : r.left;
    const below = r.bottom + gap + h <= innerHeight || r.top < h + gap;
    p.style.left = `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`;
    p.style.top = `${Math.max(8, below ? r.bottom + gap : r.top - h - gap)}px`;
    this.items[0]?.focus();
  }

  close() { if (this.panel().nativeElement.matches(':popover-open')) this.panel().nativeElement.hidePopover(); }

  toggled(e: Event) {
    const open = (e as ToggleEvent).newState === 'open';
    this.isOpen.set(open);
    this.button?.setAttribute('aria-expanded', String(open));
  }

  picked(e: Event) {
    const item = (e.target as HTMLElement).closest<HTMLElement>('[role=menuitem]');
    if (item && !item.matches(':disabled')) { this.close(); }
  }

  key(e: KeyboardEvent) {
    if (e.key === 'Tab') { this.close(); return; }
    const step = ({ ArrowDown: 1, ArrowUp: -1, Home: 0, End: 0 } as Record<string, number>)[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const list = this.items, n = list.length;
    if (!n) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    list[e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + step + n) % n]?.focus();
  }
}
