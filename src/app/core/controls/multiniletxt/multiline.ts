import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnInit, Output, viewChild } from '@angular/core';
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
  @Input() row: any = [];
  @Input() standalone: boolean = false;
  @Input() ds: any[] = [];
  @Input() maxlength = 4000;
  @Input() placeholder = '';

  private box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  ngOnInit() {
    if (this.standalone) {
      this.row = [{ d: '', i: '0', l: '0', n: '', r: '1', t: '1', txt: '', v: '' }];
    }
  }

  ngAfterViewInit() {
    this.grow();
  }

  get text(): string {
    return this.row?.['v'] ?? this.row?.['d'] ?? '';
  }

  get count(): number {
    return String(this.text ?? '').length;
  }

  get minRows(): number {
    const s = Number(this.row?.['s']) || 3;
    return Math.min(Math.max(s, 2), 6);
  }

  typed(v: string) {
    this.row['v'] = v;
    this.grow();
    this.itemchanged.emit(this.row);
  }

  clear() {
    this.row['v'] = null;
    this.itemchanged.emit(this.row);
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
