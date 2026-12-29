import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input
} from '@angular/core';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { catchError } from 'rxjs';
import { GhoIcon } from '../ui/icon';
import { GHODataWindow } from "../datawindow/datawindow";

@Component({
  selector: 'gho-preview',
  standalone: true,
  imports: [GhoIcon, GHODataWindow],
  templateUrl: './preview.html',
  styleUrl: './preview.scss',
})
export class GHOPreView implements OnInit, OnChanges {
  constructor(private cdr: ChangeDetectorRef) {}
  readonly rows = input<any[]>([]);
  readonly criteria = input<boolean>(false);
  readonly title = input<string>('');
  readonly tag = input<string>('');
  readonly key = input<string>('0');
  readonly edit = input<boolean>(false);
  readonly refresh = input<boolean>(false);
  readonly add = input<boolean>(false);
  
  ds: any[] = [];
  srv = inject(GHOService);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  isEdit: boolean = false;
  cols: string[] = [];
  loading = false;

  /** Saved from the edit form: close it and reload. */
  saved() {
    this.isEdit = false;
    this.get();
  }
  ngOnInit() {
  }

  closeedit() {
    this.isEdit = false;
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (this.key()=='0') return ;
    if (changes['key']) {
      if (changes['key'].currentValue != undefined && changes['key'].currentValue !== null) {
        if (changes['key'].currentValue != changes['key'].previousValue) {
          this.get();
        }
      }
    }
  }

  itemchanged(e: any = {}): void {
    const idx = this.ds.findIndex((x: any) => x['i'] === e['i']);
    if (idx != undefined && idx != null && idx >= 0) {
      this.ds[idx] = e;
    }
  }

  get() {
    this.loading = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c8', V: "1" });
    this.tv.push({ T: 'c9', V: this.tag() });
    if (this.criteria()) {
      this.tv.push({ T: 'c1', V: '1' });
    }
    this.tv.push({ T: 'c10', V: '1' });
    this.srv
      .getdata('dst', this.tv)
      .pipe(
        catchError((err) => {
          this.loading = false;
          this.cdr.detectChanges();
          this.srv.openDialog(this.tag(), 'e', this.res.Info);
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        this.loading = false;
        if (r.Status == 1) {
          this.ds = r.Data[0];
          if (this.ds.length > 0) {
            this.cols = Object.keys(this.ds[0]);
            this.cols.splice(0, 1);
          }

          /* this.ds.forEach((f) => {
            f['v'] = f['d'];
          }); */
          this.cdr.detectChanges();
        } else {
          this.cdr.detectChanges();
          this.srv.openDialog(this.tag(), 'w', this.res.Info);
        }
      });
  }
}
