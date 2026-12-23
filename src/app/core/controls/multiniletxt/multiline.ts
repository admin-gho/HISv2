import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, OnInit, Output, viewChild, input, model } from '@angular/core';
import { GhoIcon } from '../ui/icon';

/**
 * Multi-line text. row.v = the text. Grows with its content (up to about 12 lines).
 * Class kept as PRXLookUpEdit so existing imports still work; PRXMultiline is the same class.
 */
@Component({
  selector: 'prx-multiline',
  templateUrl: './multiline.html',
  styleUrls: ['./multiline.scss'],
  imports: [GhoIcon],
})
export class PRXLookUpEdit implements OnInit, AfterViewInit {
  constructor(private cdr: ChangeDetectorRef) {}
  @Output() itemchanged = new EventEmitter<any[]>();
  readonly row = model<any>([]);
  readonly standalone = input<boolean>(false);
  readonly ds = input<any[]>([]);
  readonly maxlength = input(4000);
  readonly placeholder = input('');

  private box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  ngOnInit() {
    if (this.standalone()) {
      this.row.set([{ d: '', i: '0', l: '0', n: '', r: '1', t: '1', txt: '', v: '' }]);
    }
  }

  ngAfterViewInit() {
    this.grow();
  }

  get text(): string {
    const row = this.row();
    return row?.['v'] ?? row?.['d'] ?? '';
  }

  get count(): number {
    return String(this.text ?? '').length;
  }

  get minRows(): number {
    const s = Number(this.row()?.['s']) || 3;
    return Math.min(Math.max(s, 2), 6);
  }

  typed(v: string) {
    const row = this.row();
    row['v'] = v;
    this.grow();
    this.itemchanged.emit(row);
  }

  clear() {
    const row = this.row();
    row['v'] = null;
    this.itemchanged.emit(row);
    this.cdr.detectChanges();
    setTimeout(() => this.grow(), 0);
  }

  /** Fit the height to the text, max about 12 lines. */
  grow() {
    const el = this.box()?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 320) + 'px';
  }
}

export { PRXLookUpEdit as PRXMultiline };
