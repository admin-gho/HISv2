import { ChangeDetectionStrategy, Component, computed, ElementRef, input, model, output, signal, viewChild } from '@angular/core';
import { GhoIcon } from './icon';
import { GhoPop } from './pop';

let nextId = 0;

/** Search box with a grouped list of suggestions under it. The parent filters the groups by [(query)]. */
@Component({
  selector: 'gho-suggest',
  imports: [GhoIcon, GhoPop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gho-field">
      <gho-icon class="gho-prefix">search</gho-icon>
      <input #box class="gho-control" role="combobox" aria-autocomplete="list" autocomplete="off" [placeholder]="label()"
        [attr.aria-label]="label()" [attr.aria-expanded]="open()" [attr.aria-controls]="open() ? id : null"
        [attr.aria-activedescendant]="open() && active() >= 0 ? id + '-' + active() : null" [value]="query()"
        (input)="query.set($any($event.target).value); active.set(-1); open.set(true)" (focus)="open.set(true)" (click)="open.set(true)"
        (blur)="open.set(false)" (keydown)="key($event)">
    </div>
    <gho-pop [anchor]="box" [(open)]="open" width="anchor">
      <div class="gho-pop-panel gho-suggest-list" role="listbox" [id]="id" [attr.aria-label]="label()" (pointerdown)="$event.preventDefault()" (mousedown)="$event.preventDefault()">
        @for (g of numbered(); track g.group) {
          <div role="group" [attr.aria-label]="g.group">
            <div class="gho-suggest-group" aria-hidden="true">{{ g.group }}</div>
            @for (o of g.items; track o.text) {
              <div role="option" class="gho-menu-item" [id]="id + '-' + o.i" [class.active]="o.i === active()" [attr.aria-selected]="has(o.text)" (click)="pick(o.text)">
                @if (has(o.text)) { <gho-icon>check</gho-icon> }{{ o.text }}
              </div>
            }
          </div>
        } @empty { <div class="gho-suggest-group">No matches</div> }
      </div>
    </gho-pop>
  `,
})
export class GhoSuggest {
  readonly label = input.required<string>();
  readonly groups = input.required<{ group: string; items: string[] }[]>();
  /** Already picked texts, shown with a check mark. */
  readonly chosen = input<string[]>([]);
  readonly query = model('');
  readonly picked = output<string>();

  readonly id = `gho-suggest-${nextId++}`;
  readonly open = signal(false);
  readonly active = signal(-1);
  readonly numbered = computed(() => { let i = 0; return this.groups().map((g) => ({ group: g.group, items: g.items.map((text) => ({ text, i: i++ })) })); });
  private readonly flat = computed(() => this.groups().flatMap((g) => g.items));
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  has(t: string) { return this.chosen().some((c) => c.toLowerCase() === t.toLowerCase()); }
  pick(t: string) {
    this.picked.emit(t);
    this.query.set('');
    this.box().nativeElement.value = '';
    this.active.set(-1);
    this.open.set(false);
  }
  key(e: KeyboardEvent) {
    const n = this.flat().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.open()) this.open.set(true);
      if (!n) return;
      this.active.set(e.key === 'ArrowDown' ? (this.active() + 1) % n : (this.active() <= 0 ? n : this.active()) - 1);
      setTimeout(() => document.getElementById(`${this.id}-${this.active()}`)?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Enter' && this.open() && this.active() >= 0) {
      e.preventDefault();
      this.pick(this.flat()[this.active()]);
    }
  }
}
