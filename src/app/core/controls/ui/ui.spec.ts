import { Component, signal, TemplateRef, viewChild, ViewContainerRef, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { installBrowserStubs } from '../../../../testing/browser-stubs';
import { GHO_DIALOG_DATA, GHO_TABS, GhoDateInput, GhoDatePop, GhoDialog, GhoDialogRef, GhoGrid, GhoMenu, GhoSuggest } from './index';

const tick = () => new Promise((r) => setTimeout(r));
const click = (el: Element | null | undefined) => { (el as HTMLElement).click(); };
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const button = (text: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent!.trim().includes(text));

beforeEach(() => installBrowserStubs());
afterEach(() => document.querySelectorAll('[popover]').forEach((e) => e.remove()));

describe('GhoTabs', () => {
  @Component({ imports: [...GHO_TABS], template: `
    <gho-tabs [(selectedIndex)]="i"><gho-tab label="One">first</gho-tab><gho-tab label="Two"><ng-template ghoTabContent>second</ng-template></gho-tab></gho-tabs>` })
  class Host { i = signal(0); }

  it('switches by click and arrow key, and creates lazy content only when shown', async () => {
    const f = TestBed.createComponent(Host); await f.whenStable();
    const el: HTMLElement = f.nativeElement, tabs = el.querySelectorAll<HTMLElement>('[role=tab]');
    expect(el.textContent).not.toContain('second');
    click(tabs[1]); await f.whenStable();
    expect(f.componentInstance.i()).toBe(1);
    expect(el.textContent).toContain('second');
    key(tabs[1], 'ArrowLeft'); await f.whenStable();
    expect(f.componentInstance.i()).toBe(0);
  });
});

describe('GhoMenu', () => {
  @Component({ imports: [GhoMenu], template: `<gho-menu label="More"><button trigger type="button">Open</button><button role="menuitem" type="button" (click)="n = n + 1">Print</button></gho-menu>` })
  class Host { n = 0; }

  it('opens, focuses the first item, runs it once and closes', async () => {
    const f = TestBed.createComponent(Host); document.body.append(f.nativeElement); await f.whenStable();
    const trigger = f.nativeElement.querySelector('[trigger]');
    click(trigger); await f.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent).toBe('Print');
    click(button('Print')); await f.whenStable();
    expect(f.componentInstance.n).toBe(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('GhoDialog', () => {
  @Component({ template: `<p>{{ data.text }}</p><button type="button" (click)="ref.close('yes')">OK</button>` })
  class Box { data = inject(GHO_DIALOG_DATA); ref = inject<GhoDialogRef<Box, string>>(GhoDialogRef); }
  @Component({ template: `<ng-template #t><b>from template</b></ng-template>` })
  class Host { t = viewChild.required<TemplateRef<unknown>>('t'); vcr = inject(ViewContainerRef); }

  it('passes data, returns the result once and gives focus back', async () => {
    const opener = document.createElement('button'); document.body.append(opener); opener.focus();
    const seen: unknown[] = [];
    TestBed.inject(GhoDialog).open(Box, { data: { text: 'Hello' } }).afterClosed().subscribe((r) => seen.push(r));
    expect(document.querySelector('.gho-dialog')!.textContent).toContain('Hello');
    click(button('OK')); await tick();
    expect(seen).toEqual(['yes']);
    expect(document.querySelector('.gho-dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('Esc closes it, unless disableClose is set', () => {
    const d = TestBed.inject(GhoDialog);
    const keep = d.open(Box, { data: {}, disableClose: true });
    key(document.querySelector('.gho-dialog')!, 'Escape');
    expect(document.querySelector('.gho-dialog')).not.toBeNull();
    keep.close();
    d.open(Box, { data: {} });
    key(document.querySelector('.gho-dialog')!, 'Escape');
    expect(document.querySelector('.gho-dialog')).toBeNull();
  });

  it('opens a template of the calling component', async () => {
    const f = TestBed.createComponent(Host); await f.whenStable();
    const ref = TestBed.inject(GhoDialog).openTemplate(f.componentInstance.t(), f.componentInstance.vcr);
    expect(document.querySelector('.gho-dialog')!.textContent).toBe('from template');
    ref.close();
    expect(document.querySelector('.gho-dialog')).toBeNull();
  });
});

describe('dates', () => {
  @Component({ imports: [GhoDatePop, GhoDateInput, ReactiveFormsModule], template: `
    <button #b type="button">day</button><gho-date-pop [anchor]="b" [(open)]="open" [value]="day" [min]="day" (picked)="got.push($event)" />
    <gho-date-input label="Discharge" [formControl]="ctl" />` })
  class Host { open = signal(false); day = new Date(2026, 4, 10); got: Date[] = []; ctl = new FormControl<Date | null>(null); }
  const day = (d: Date) => document.querySelector<HTMLButtonElement>(`[data-day="${d.toDateString()}"]`)!;

  it('emits a changed day, skips the same day and blocks days before min', async () => {
    const f = TestBed.createComponent(Host); await f.whenStable();
    const h = f.componentInstance;
    h.open.set(true); await f.whenStable();
    expect(day(new Date(2026, 4, 9)).disabled).toBe(true);
    click(day(h.day)); await f.whenStable();
    expect(h.open()).toBe(false);
    expect(h.got).toEqual([]);
    h.open.set(true); await f.whenStable();
    click(day(new Date(2026, 4, 12))); await f.whenStable();
    expect(h.got).toEqual([new Date(2026, 4, 12)]);
  });

  it('works as a form control with Date values', async () => {
    const f = TestBed.createComponent(Host); await f.whenStable();
    f.componentInstance.ctl.setValue(new Date(2026, 0, 5)); await f.whenStable();
    expect(f.nativeElement.textContent).toContain('5 Jan 2026');
    click(f.nativeElement.querySelector('.gho-date-input')); await f.whenStable();
    click(day(new Date(2026, 0, 20)));
    expect(f.componentInstance.ctl.value).toEqual(new Date(2026, 0, 20));
  });
});

describe('GhoGrid', () => {
  it('sorts, filters, pages and emits the clicked row', async () => {
    const f = TestBed.createComponent(GhoGrid);
    f.componentRef.setInput('rows', [{ n: 10, s: 'b' }, { n: 9, s: 'a' }, { n: 2, s: 'ab' }]);
    f.componentRef.setInput('cols', ['n', 's']); f.componentRef.setInput('pageSize', 2);
    const picked: any[] = []; f.componentInstance.rowClick.subscribe((r) => picked.push(r));
    await f.whenStable();
    const cells = () => Array.from(f.nativeElement.querySelectorAll('tbody tr')).map((r: any) => r.cells[0].textContent);
    expect(cells()).toEqual(['10', '9']);
    f.componentInstance.sortBy('n'); await f.whenStable();
    expect(cells()).toEqual(['2', '9']);
    f.componentInstance.page.set(1); f.componentRef.setInput('filter', 'A'); await f.whenStable();
    expect(cells()).toEqual(['2', '9']);
    click(f.nativeElement.querySelector('tbody tr'));
    expect(picked).toEqual([{ n: 2, s: 'ab' }]);
    f.componentRef.setInput('filter', 'zzz'); await f.whenStable();
    expect(f.nativeElement.textContent).toContain('No matching rows');
  });
});

describe('GhoSuggest', () => {
  it('picks with the keyboard and clears the box', async () => {
    const f = TestBed.createComponent(GhoSuggest);
    f.componentRef.setInput('label', 'Search reasons'); f.componentRef.setInput('groups', [{ group: 'General', items: ['Fever', 'Cough'] }]);
    const got: string[] = []; f.componentInstance.picked.subscribe((t) => got.push(t));
    await f.whenStable();
    const box: HTMLInputElement = f.nativeElement.querySelector('input');
    box.value = 'c'; box.dispatchEvent(new Event('input')); await f.whenStable();
    key(box, 'ArrowDown'); key(box, 'ArrowDown'); key(box, 'Enter'); await f.whenStable();
    expect(got).toEqual(['Cough']);
    expect(box.value).toBe('');
  });
});
