import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  input, model
} from '@angular/core';
import { ghoresult, tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import { catchError } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { PRXLookUp } from '../lookup/lookpup';
import { PRXDate } from '../date/date';
import { PRXLookUpEdit } from '../lookupedit/lookpupedit';
import { PRXLookUpEdit as PRXMultiline } from '../multiniletxt/multiline';
import { GhoIcon } from '../ui/icon';
import { GhoSpinner } from '../ui/spinner';
interface PresaveEvent {
  data: any;
  resolve: (result: boolean) => void;
}

@Component({
  selector: 'gho-dw',
  standalone: true,
  imports: [FormsModule, PRXLookUp, PRXDate, PRXLookUpEdit, PRXMultiline, GhoIcon, GhoSpinner],
  templateUrl: './datawindow.html',
  styleUrl: './datawindow.scss',
})
export class GHODataWindow implements OnInit, OnChanges {
  constructor(private cdr: ChangeDetectorRef) { }
  readonly rows = input<any[]>([]);
  readonly extvalues = input<any[]>([]);
  readonly criteria = input<boolean>(false);
  readonly showcancel = input<boolean>(true);
  readonly title = model<string>('');
  readonly tag = model<string>('');
  readonly key = model<string>('0');
  readonly getkey = input<number>(0);
  readonly savetext = input<string>('Save');
  readonly detailkey = model<string>('0');
  readonly ds = model<[][]>([]);
  readonly handle = input<number>(0);
  @Output() closeedit = new EventEmitter<boolean | null>();
  @Output() saveSuccess = new EventEmitter<[string, string]>();
  @Output() postsave = new EventEmitter<string>();
  @Output() presave = new EventEmitter<PresaveEvent>();
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  cols: string[] = [];
  random: number = 0;
  /** True while a save is running (disables the Save button). */
  saving = false;
  /** Set after a save attempt so empty required fields are shown in red. */
  tried = false;

  isEmpty(f: any): boolean {
    return f?.['v'] === null || f?.['v'] === undefined || String(f['v']).trim() === '';
  }

  isMissing(f: any): boolean {
    return !this.criteria() && f?.['r'] == '1' && this.isEmpty(f);
  }

  /** Number of required fields still empty. */
  get missingCount(): number {
    return this.criteria() ? 0 : this.ds().filter((f: any) => this.isMissing(f)).length;
  }

  ngOnInit() {
    if (this.criteria()) {
    }
  }

  basisFor(l: number): string {
  switch (l) {
    case 0: return '50px'; // small
    case 1: return '150px'; // small
    case 2: return '250px'; // medium
    case 3: return '350px'; // large
    case 4: return '450px'; // x-large
    case 5: return '1000px'; // xx-large
    default: return '150px';
  }
}


  getmodified(): string {
    let vs: tags[] = [];
    let msg = '';
    if (this.criteria()) {
      this.ds().forEach((f) => {
        if (f['v'] != null && f['v'] != undefined && String(f['v']).trim() != '' && f['v'] != '0') {
          vs.push({ T: f['i'], V: f['v'] });
        }
      });
    } else {
      this.ds().forEach((f) => {
        if (f['r'] == '1' && (f['v'] == null || f['v'] === undefined || f['v'].length == 0)) {
          msg = msg + f['n'] + '<br>';
        } else {
          if (f['t'] === 13 && f['txt'].length > 2) {
            const parsed = new Date(f['v']);
            if (!isNaN(parsed.getTime())) {
              if (f['v'].length === 10) {
                f['v'] = f['v'] + ' ' + f['txt'];
              } else {
                f['v'] = parsed.toISOString().split('T')[0] + ' ' + f['txt'];
              }
            }
          }

          if (f['v'] != f['d']) {
            {
              if (f['v'] != null && f['v'] != undefined) {
                vs.push({ T: f['i'], V: f['v'] });
              }
            }
          }
        }
      });
    }
    if (msg.length > 2) {
      this.srv.openDialog(
        this.title(),
        'e',
        '<b class=required>Following information is required</b> <br>' + msg,
      );
      return 'error';
    }
    if (vs == undefined || vs == null || vs.length <= 0) {
      return '';
    }
    return JSON.stringify(vs);
  }

  refresh() {
    this.ds().forEach((f) => {
      f['v'] = null;
      f['d'] = null;
    });
    this.random = Math.random();
    this.cdr.detectChanges();
  }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['handle']) {
      this.setextvalues();
      this.cdr.detectChanges();
      let v = this.ds();
      this.ds.set([]);
      this.ds.set(v);
    }
    if (changes['getkey']) {
      this.get();
    }

    if (changes['key']) {
      if (changes['key'].currentValue != undefined && changes['key'].currentValue !== null) {
        if (changes['key'].currentValue != changes['key'].previousValue) {
          this.get();
          this.cdr.detectChanges();
          this.get();
        }
      }
    }

    if (changes['ds']) {
      if (changes['ds'].currentValue != undefined && changes['ds'].currentValue !== null) {
        if (changes['ds'].currentValue != changes['ds'].previousValue) {
          this.cdr.detectChanges();
        }
      }
    }
  }

  itemchanged(e: any = {}): void {
    const idx = this.ds().findIndex((x: any) => x['i'] === e['i']);
    if (idx != undefined && idx != null && idx >= 0) {
      this.ds()[idx] = e;
    }
  }

  datechanged(e: any): void { }

  retrievedata(t: string, ti: string, k: string, dk: string) {
    this.tag.set(t);
    this.detailkey.set(dk);
    this.title.set(ti);
    this.key.set(k);
    this.get();
  }
  close() {
    this.closeedit.emit(false);
  }
  private triggerPresave(data: any): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (!this.presave.observed) {
        resolve(true);
        return;
      }
      this.presave.emit({ data, resolve });
    });
  }

  async save() {
    this.tried = true;
    const result = await this.triggerPresave({ ds: this.ds(), tag: this.tag(), key: this.key() });
    if (!result) {
      this.srv.openDialog(this.tag(), 'w', 'Presave Failed.');
      return;
    }
    const modified = this.getmodified();
    if (modified == 'error') {
      return;
    }
    if (modified.length <= 0) {
      this.utl.snakwarning(this.title() + ' No changes to save.');
      return;
    }
    if (this.key() == undefined || this.key() == null || this.key().trim() == '') {
      this.srv.openDialog(this.tag(), 'w', 'Unauthorized save operation.');
      return;
    }
    if (this.key() == 'xx') {
      this.key.set('0');
    }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key() });
    if (this.detailkey()) {
      this.tv.push({ T: 'dk2', V: this.detailkey() });
    }
    this.tv.push({ T: 'c1', V: modified });
    this.tv.push({ T: 'c9', V: this.tag() });
    this.tv.push({ T: 'c10', V: '4' });
    this.saving = true;
    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.saving = false;
          this.cdr.detectChanges();
          this.srv.openDialog(this.tag(), 'e', err?.message ?? 'Save failed. Please try again.');
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        this.saving = false;
        this.cdr.detectChanges();
        if (r.Status == 1) {
          this.tried = false;
          if (this.key() == '0') {
            this.key.set(this.res.Info);
            this.postsave.emit(this.key());
          }
          this.utl.snaksucess(this.title() + ' saved successfully. ref # : ' + r.Info);
          this.saveSuccess.emit([this.key(), this.tag()]);
        } else {
          this.srv.openDialog(this.tag(), 'w', this.res.Info);
        }
      });
  }

  setextvalues() {
    this.extvalues().forEach((s) => {
      const index = this.ds().findIndex((d) => d['n'] === s['i']);
      if (index !== -1) {
        this.ds()[index]['v'] = s['t'];
      }
    });
  }
  get() {
    if (this.key() == undefined || this.key() == null || this.key() == '') {
      this.ds.set([]);
      return;
    }

    if (this.key() == 'xx') {
      this.key.set('0');
    }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.key() });
    this.tv.push({ T: 'c9', V: this.tag() });
    if (this.criteria()) {
      this.tv.push({ T: 'c1', V: '1' });
    }
    this.tv.push({ T: 'c10', V: '2' });

    this.srv
      .getdata('dwops', this.tv)
      .pipe(
        catchError((err) => {
          this.srv.openDialog(this.tag(), 'e', err?.message ?? 'Failed to load data.');
          throw err;
        }),
      )
      .subscribe((r) => {
        this.res = r;
        if (r.Status == 1) {
          this.ds.set(r.Data?.[0] ?? []);
          this.setextvalues();
          this.ds().forEach((f) => {
            if (f['t'] === 13) {
              const parsed = new Date(f['d']);
              if (!isNaN(parsed.getTime())) {
                f['txt'] = parsed.toTimeString().split(' ')[0];
              }
            }
            f['v'] = f['d'];
          });
          this.cdr.markForCheck();
          this.cdr.detectChanges();
        } else {
          this.srv.openDialog(this.tag(), 'w', this.res.Info);
        }
      });
  }
}
