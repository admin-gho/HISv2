import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { GHOService } from '../services/ghosrvs';
import { installBrowserStubs } from '../../testing/browser-stubs';
import { Invoices } from './accounts/invoice/invoice';
import { Patients } from './patients/patient';

/** Every call waits until the test answers it. Fictional patients only. */
interface Call { action: string; tags: { T: string; V: string }[]; reply: Subject<any> }

const settle = async (f: { whenStable(): Promise<unknown> }) => { await new Promise((r) => setTimeout(r)); await f.whenStable(); };

const setup = () => {
  installBrowserStubs();
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const srv = TestBed.inject(GHOService), calls: Call[] = [];
  vi.spyOn(srv, 'getdata').mockImplementation(((action: string, tags: any[]) => {
    const reply = new Subject<any>();
    calls.push({ action, tags: [...tags], reply });
    return reply;
  }) as any);
  vi.spyOn(srv, 'openDialog').mockImplementation((() => undefined) as any);
  return calls;
};
const answer = (c: Call, Data: any[][]) => { c.reply.next({ Status: 1, Info: '', Data }); c.reply.complete(); };
const of = (calls: Call[], id: string) => calls.filter((c) => c.tags.some((t) => t.T === 'dk1' && t.V === id));
const person = (id: string) => [[{ ID: id, MRN: 'MRN-' + id, Patient: `Patient ${id} Fictional`, nextdr: 'Doctor of ' + id, nextdt: '2027-01-0' + id.slice(-1) }], [], [], [], [], []];

describe('switching patient', () => {
  it('clears the previous patient at once and ignores their late replies', async () => {
    const calls = setup();
    const f = TestBed.createComponent(Patients); await settle(f);
    const text = () => (f.nativeElement as HTMLElement).textContent!;

    await f.componentInstance.getp('101'); await settle(f);
    const first = of(calls, '101');
    expect(first.length).toBeGreaterThan(1);
    answer(first[0], person('101')); await settle(f);
    expect(text()).toContain('101');

    await f.componentInstance.getp('102'); await settle(f);
    expect(text()).not.toContain('101');
    first.slice(1).forEach((c) => answer(c, person('101'))); await settle(f);
    expect(text()).not.toContain('101');

    of(calls, '102').forEach((c) => answer(c, person('102'))); await settle(f);
    expect(text()).toContain('Doctor of 102');
  });
});

describe('failed load', () => {
  it('is not shown as an empty day, and Try again asks for the same data', async () => {
    const calls = setup();
    const f = TestBed.createComponent(Invoices); await settle(f);
    const el: HTMLElement = f.nativeElement, load = calls.filter((c) => c.action === 'acct');
    load[0].reply.error(new Error('offline')); await settle(f);
    expect(el.textContent).toContain('Could not load invoices');
    expect(el.textContent).not.toContain('No invoices for this day');

    el.querySelector<HTMLButtonElement>('gho-load-error button')!.click(); await settle(f);
    const again = calls.filter((c) => c.action === 'acct');
    expect(again.length).toBe(2);
    expect(again[1].tags).toEqual(load[0].tags);
    answer(again[1], [[{}], [], [], []]); await settle(f);
    expect(el.textContent).toContain('No invoices for this day');
  });
});
