import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { installBrowserStubs } from '../../../../testing/browser-stubs';
import { GHOService } from '../../../services/ghosrvs';
import { GhoMessageBox } from './message-box';

const box = () => document.querySelector<HTMLElement>('.mb')!;
const buttons = () => Array.from(box().querySelectorAll('.mb-foot button')).map((b) => b.textContent!.trim());
const press = (text: string) => Array.from(box().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === text)!.click();

describe('message box', () => {
  beforeEach(() => { installBrowserStubs(); TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] }); });
  afterEach(() => document.querySelectorAll('.gho-dialog-layer').forEach((e) => e.remove()));

  it.each([['s', 'success', 'OK'], ['w', 'warning', 'OK'], ['e', 'error', 'Close']])('openDialog type %s shows the logo and one button', (code, type, label) => {
    TestBed.inject(GHOService).openDialog('Lab', code, '<b>Required</b><script>bad()</script>');
    expect(box().dataset['type']).toBe(type);
    expect(box().querySelector('header')!.firstElementChild!.getAttribute('src')).toMatch(/\.png$/);
    expect(box().querySelector('.mb-msg b')!.textContent).toBe('Required');
    expect(box().querySelector('script')).toBeNull();
    expect(buttons()).toEqual([label]);
    press(label);
    expect(box()).toBeNull();
  });

  it('does not stack the same message, and shows it again after closing', () => {
    const srv = TestBed.inject(GHOService), count = () => document.querySelectorAll('.mb').length;
    srv.openDialog('Login', 'w', 'Invalid password'); srv.openDialog('Signin', 'e', 'Invalid password');
    expect(count()).toBe(1);
    press('OK'); expect(count()).toBe(0);
    srv.openDialog('Login', 'w', 'Invalid password'); expect(count()).toBe(1);
    press('OK');
  });

  it('confirm() is true only for the confirm button', async () => {
    const ask = () => TestBed.inject(GhoMessageBox).confirm('Delete?', 'Fictional <record>', 'Delete', 'Cancel');
    let answer = ask();
    expect(buttons()).toEqual(['Cancel', 'Delete']);
    expect(box().querySelector('.mb-msg')!.textContent).toBe('Fictional <record>');
    press('Cancel'); expect(await answer).toBe(false);
    answer = ask(); press('Delete'); expect(await answer).toBe(true);
    answer = ask(); box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); expect(await answer).toBe(false);
  });
});
