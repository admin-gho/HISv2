import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, RouteReuseStrategy } from '@angular/router';
import { AppComponent } from './app';
import { routes } from './app.routes';
import { TabRouteReuseStrategy } from './layout/tab-route-reuse-strategy';
import { AuthService } from './core/auth/auth.service';
import { GHOService } from './services/ghosrvs';
import { installBrowserStubs } from '../testing/browser-stubs';

const setup = () => {
  TestBed.configureTestingModule({
    imports: [AppComponent],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes), { provide: RouteReuseStrategy, useClass: TabRouteReuseStrategy }],
  });
  return { router: TestBed.inject(Router), http: TestBed.inject(HttpTestingController) };
};

describe('AppComponent', () => {
  beforeEach(() => { installBrowserStubs(); localStorage.clear(); sessionStorage.clear(); });

  it('creates the app', () => {
    setup();
    expect(TestBed.createComponent(AppComponent).componentInstance).toBeTruthy();
  });

  it('sends a signed-out visitor to the login page, also from a deep link', async () => {
    const { router } = setup();
    await router.navigateByUrl('/laboratory?x=1');
    expect(router.url).toBe('/login');
  });

  it('posts API calls with the same body and headers as before', () => {
    const { http } = setup();
    sessionStorage.setItem('t', JSON.stringify('tok'));
    TestBed.inject(GHOService).getdata('helper', [{ T: 'dk1', V: '7' }, { T: 'c10', V: '22' }] as any).subscribe();
    const { request } = http.expectOne((r) => r.method === 'POST');
    expect(request.headers.get('Content-Type')).toBe('application/JSON');
    expect(request.headers.get('Cache-Control')).toBe('no-cache');
    expect(request.body).toMatchObject({ Token: 'tok', Action: 'helper', Mode: 'WEB-HIS' });
    expect(request.body.Tags.map((t: any) => t.T)).toEqual(['dk1', 'c10', 'c20']);
  });

  it('does not call the API without a token', () => {
    const { http } = setup();
    TestBed.inject(GHOService).getdata('helper', []).subscribe();
    http.expectNone(() => true);
  });

  it('logs in only when the API accepts, and clears the session on logout', () => {
    const { http } = setup();
    const auth = TestBed.inject(AuthService);
    auth.login('example', 'wrong').subscribe({ error: () => {} });
    http.expectOne((r) => r.body.Action === 'cred').flush({ Status: 0, Info: 'Invalid', Data: [] });
    expect(auth.isLoggedIn()).toBe(false);
    auth.login('example', 'right').subscribe({ error: () => {} });
    http.expectOne((r) => r.body.Action === 'cred').flush({ Status: 1, Info: '', Data: [[{ t: 'tok', n: 'Example', role: 'a', r: 'dashboard' }], [{ updateRequired: 0 }]] });
    expect(auth.isLoggedIn()).toBe(true);
    auth.logout();
    expect(auth.isLoggedIn()).toBe(false);
    expect(sessionStorage.length + localStorage.length).toBe(0);
  });
});
