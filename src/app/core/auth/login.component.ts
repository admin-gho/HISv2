import { BRAND_LOGO } from '../brand';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './auth.service';
import { tags, ghoresult } from '../../model/ghomodel';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { UpdateButtonComponent } from './updator';
import { BUILD_INFO } from '../../generated/build-info';
import { TabsService } from '../../layout/tabs.service';
import { environment } from '../../../environments/environment';
import { GhoIcon } from '../controls/ui/icon';

@Component({
  standalone: true,
  selector: 'prx-login',
  imports: [CommonModule, ReactiveFormsModule, FormsModule, GhoIcon, UpdateButtonComponent],
  template: `
    <section class="login-page">
      <!-- ================= LEFT : FORM ================= -->
      <div class="left">
        <div class="left-inner">
          <div class="brand">
            <img [src]="logoUrl" class="logo" alt="Hospital logo" />
            <div class="tagline">SECURE &bull; CONNECTED &bull; EFFICIENT</div>
          </div>

          <div class="welcome">
            <h1>Welcome back <span class="wave">👋</span></h1>
            <p>Sign in to access your hospital operations</p>
          </div>

          @if (projectName !== 'PRXHIS') {
            <div class="quick">
              <span class="quick-title">Quick login (Demo)</span>
              <div class="quick-row">
                <button type="button" class="chip" (click)="userselection('A')">
                  <gho-icon>manage_accounts</gho-icon>Admin
                </button>
                <button type="button" class="chip" (click)="userselection('D')">
                  <gho-icon>inpatient</gho-icon>Doctor
                </button>
                <button type="button" class="chip" (click)="userselection('R')">
                  <gho-icon>nest_clock_farsight_analog</gho-icon>Scheduler
                </button>
              </div>
            </div>
            <div class="divider"><span>or sign in with email</span></div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="form" autocomplete="on">
            <label class="lbl" for="userName">Work email</label>
            <div class="field">
              <gho-icon class="lead">mail_outline</gho-icon>
              <input
                id="userName"
                [type]="hideUser ? 'password' : 'text'"
                formControlName="userName"
                placeholder="e.g., john.doe@youremail.com"
                autocomplete="username"
              />
              <button
                type="button"
                class="eye"
                (click)="hideUser = !hideUser"
                [attr.aria-label]="hideUser ? 'Show email' : 'Hide email'"
              >
                <gho-icon>{{ hideUser ? 'visibility_off' : 'visibility' }}</gho-icon>
              </button>
            </div>

            <label class="lbl pw" for="password">Password</label>
            <div class="field">
              <gho-icon class="lead">lock_outline</gho-icon>
              <input
                id="password"
                [type]="hide ? 'password' : 'text'"
                formControlName="password"
                placeholder="Enter your password"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="eye"
                (click)="hide = !hide"
                [attr.aria-label]="hide ? 'Show password' : 'Hide password'"
              >
                <gho-icon>{{ hide ? 'visibility_off' : 'visibility' }}</gho-icon>
              </button>
            </div>

            <button type="submit" class="signin">
              <span>Sign in</span>
              <gho-icon>arrow_right_alt</gho-icon>
            </button>
          </form>

          <div class="secure">
            <gho-icon>verified_user</gho-icon>
            <div>
              Secure access for authorised healthcare professionals.
              PRx HIS follows strict data privacy &amp; security standards.
            </div>
          </div>

          <div class="powered">
            Powered by <b>&#64;Global Health Opinion</b>
            <div class="meta">
              @if (appVersion) { <span>v{{ appVersion }}</span> }
              <span>Build: {{ buildDate }}</span>
            </div>
          </div>

          @if (isElectron) {
            <electorn-update [update]="pendingUpdate"></electorn-update>
          }
        </div>
      </div>

      <!-- ================= RIGHT : MARKETING ================= -->
      <div class="right">
        <div class="circle c1"></div>
        <div class="circle c2"></div>

        <div class="right-inner">
          <h2>
            Complete Hospital<br />
            Operations. <span class="accent">Simplified</span>
          </h2>
          <p class="sub">
            From patient registration to clinical care, billing and reports PRx HIS
            brings everything together for a smarter, more connected hospital.
          </p>

          <div class="features">
            @for (f of features; track f.label) {
              <div class="feat">
                <div class="ico"><gho-icon>{{ f.icon }}</gho-icon></div>
                <span>{{ f.label }}</span>
              </div>
            }
          </div>
        </div>

        <div class="preview-wrap">
          <img src="hospital-dashboard-mockup.png" alt="PRx HIS dashboard preview" class="preview" />
          
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        --blue-500: #3b82f6;
        --blue-400: #5aa2ff;
        --blue-700: #0b4fc4;
        --ink: #0f172a;
        --muted: #64748b;
        --line: #e2e8f0;
        font-family: 'Inter', 'Segoe UI', Roboto, Arial, sans-serif;
      }

      .login-page {
        display: flex;
        height: 100vh;
        background: #fff;
      }

      /* ---------- LEFT (form side) ---------- */
      .left {
        flex: 0 0 45%;
        max-width: 45%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #fff;
        padding: 32px;
        box-sizing: border-box;
        overflow-y: auto;
      }
      .left-inner {
        width: 100%;
        max-width: 420px;
        display: flex;
        flex-direction: column;
        margin: auto;
      }
      .brand {
        text-align: center;
      }
      .logo {
        max-height: 72px;
        object-fit: contain;
      }
      .tagline {
        margin-top: 14px;
        font-size: 12px;
        letter-spacing: 0.28em;
        color: #64748b;
        font-weight: 500;
        white-space: nowrap;
      }

      .welcome {
        text-align: center;
        margin-top: 32px;
      }
      .welcome h1 {
        margin: 0;
        font-size: 32px;
        line-height: 1.15;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--ink);
      }
      .welcome .wave {
        font-size: 26px;
      }
      .welcome p {
        margin: 8px 0 0;
        font-size: 15px;
        color: var(--muted);
      }

      /* quick login */
      .quick {
        margin-top: 28px;
      }
      .quick-title {
        display: block;
        margin-bottom: 10px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--muted);
        text-align: center;
      }
      .quick-row {
        display: flex;
        gap: 10px;
      }
      .chip {
        flex: 1;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        background: #f8fafc;
        color: #1e3a8a;
        font-family: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s, border-color 0.15s;
      }
      .chip:hover {
        background: #eff6ff;
        border-color: var(--blue-500);
      }
      .chip gho-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
        line-height: 20px;
      }

      .divider {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 22px;
        font-size: 13px;
        color: var(--muted);
      }
      .divider::before,
      .divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--line);
      }

      /* form */
      .form {
        margin-top: 22px;
        display: flex;
        flex-direction: column;
      }
      .lbl {
        font-size: 14px;
        font-weight: 600;
        color: var(--ink);
        margin-bottom: 8px;
      }
      .lbl.pw {
        margin-top: 20px;
      }
      .field {
        display: flex;
        align-items: center;
        gap: 10px;
        height: 52px;
        padding: 0 10px 0 14px;
        box-sizing: border-box;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        background: #fff;
        transition: border-color 0.15s, box-shadow 0.15s;
      }
      .field:focus-within {
        border-color: var(--blue-500);
        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.16);
      }
      .field .lead {
        font-size: 22px;
        width: 22px;
        height: 22px;
        line-height: 22px;
        color: #64748b;
        flex: none;
      }
      .field input {
        flex: 1;
        min-width: 0;
        height: 100%;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 15px;
        font-family: inherit;
        color: var(--ink);
      }
      .field input::placeholder {
        color: #94a3b8;
      }
      .eye {
        border: 0;
        background: transparent;
        padding: 8px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        color: #475569;
      }
      .eye:hover {
        background: #f1f5f9;
        color: var(--ink);
      }
      .eye gho-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
        line-height: 20px;
      }

      .signin {
        margin-top: 28px;
        height: 52px;
        border: 0;
        border-radius: 12px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-family: inherit;
        font-size: 16px;
        font-weight: 600;
        color: #fff;
        background: #2563eb;
        box-shadow: 0 8px 20px rgba(37, 99, 235, 0.28);
        transition: background 0.15s, transform 0.05s;
      }
      .signin:hover {
        background: #1d4ed8;
      }
      .signin:active {
        transform: translateY(1px);
      }
      .signin gho-icon {
        font-size: 22px;
        width: 22px;
        height: 22px;
        line-height: 22px;
      }

      .secure {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        margin-top: 28px;
        font-size: 12.5px;
        line-height: 1.55;
        color: #64748b;
      }
      .secure gho-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
        line-height: 20px;
        color: #64748b;
        flex: none;
      }
      .powered {
        text-align: center;
        margin-top: 28px;
        font-size: 12px;
        color: var(--ink);
      }
      .powered b {
        font-weight: 700;
      }
      .meta {
        margin-top: 6px;
        display: flex;
        justify-content: center;
        flex-wrap: wrap;
        gap: 10px;
        color: #64748b;
        font-size: 11px;
      }

      /* ---------- RIGHT ---------- */
      .right {
        position: relative;
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background: linear-gradient(160deg, #5ca4ff 0%, #3b82f6 100%);
        color: #fff;
        text-align: left;
      }
      .circle {
        position: absolute;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.07);
        pointer-events: none;
      }
      .c1 {
        width: 520px;
        height: 520px;
        top: -260px;
        left: -140px;
      }
      .c2 {
        width: 340px;
        height: 340px;
        right: -40px;
        bottom: 60px;
      }
      .right-inner {
        position: relative;
        z-index: 1;
        flex: none;
        padding: clamp(40px, 8vh, 80px) 56px 0;
        text-align: left;
      }
      .right h2 {
        margin: 0;
        font-family: inherit;
        font-size: 38px;
        line-height: 1.2;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: #fff;
        text-align: left;
      }
      .right h2 .accent {
        color: #0b4fc4;
        font-weight: 700;
      }
      .right p.sub {
        margin: 18px 0 0;
        max-width: 520px;
        font-size: 16px;
        line-height: 1.6;
        color: rgba(255, 255, 255, 0.92);
        text-align: left;
      }
      .features {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 12px;
        max-width: 560px;
        margin-top: 30px;
      }
      .feat {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 10px;
        font-size: 12.5px;
        line-height: 1.35;
        color: rgba(255, 255, 255, 0.95);
      }
      .ico {
        width: 54px;
        height: 54px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.22);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ico gho-icon {
        font-size: 26px;
        width: 26px;
        height: 26px;
        line-height: 26px;
        color: #fff;
      }
      .preview-wrap {
        position: relative;
        z-index: 1;
        flex: 1 1 0;
        min-height: 0;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 24px 40px 0;
      }
      .preview {
        display: block;
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
      }

      /* ---------- RESPONSIVE ---------- */
      @media (max-width: 900px) {
        .right {
          display: none;
        }
        .left {
          flex: 1;
          max-width: none;
        }
      }
    `,
  ],
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  projectName = environment.project;
  readonly form = this.fb.nonNullable.group({
    userName: [
      this.projectName === 'PRXHIS' ? '' : 'admin@abbind',
      Validators.required
    ],
    password: [
      this.projectName === 'PRXHIS' ? '' : 'Password1',
      Validators.required
    ],
  });
  logoUrl = BRAND_LOGO;


  readonly features = [
    { icon: 'groups', label: 'Patient Management' },
    { icon: 'event_available', label: 'Appointments & Scheduling' },
    { icon: 'description', label: 'EMR & Clinical Workflows' },
    { icon: 'paid', label: 'Billing & Insurances' },
    { icon: 'pie_chart', label: 'Reports & Analytics' },
  ];


  pendingUpdate: any;
  appVersion = '';
  buildDate = new Date(BUILD_INFO.buildDate)
    .toLocaleString('en-US', {
      month: 'long',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    })
    .replace(' at ', ' ');

  updatePercent = 0;
  updateStage = '';
  agreeTerms = false;
  rememberMe = false;
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  userid = '';
  pw = '';
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  hide = true;
  hideUser = true;
  easylogin = 'Y';
  ds: Object[][] = [];
  o = '***';
  updating = false;
  updateMessage = '';
  isElectron = false;
  tabs = inject(TabsService);
  submit(): void {
    this.onSignIn();
  }

  async clearAllAndReload(): Promise<void> {
    // 1. Local and session storage
    localStorage.clear();
    sessionStorage.clear();

    // 2. Cookies (only those readable by JavaScript)
    document.cookie.split(';').forEach(c => {
      const name = c.split('=')[0].trim();
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    });

    // 3. Cache Storage (service worker / PWA caches)
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }

    // 4. IndexedDB
    if (indexedDB.databases) {
      const dbs = await indexedDB.databases();
      dbs.forEach(db => db.name && indexedDB.deleteDatabase(db.name));
    }

    // 5. Service workers
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }

    // 6. Reload from the server
    //window.location.reload();
  }

  userselection(role: string): void {

    if (this.projectName === 'PRXHIS') return;

    const logins: Record<string, { userName: string; password: string }> = {
      A: { userName: 'admin@abbind', password: 'Password1' },
      D: { userName: 'drpadmini', password: 'drpadmini' },
      R: { userName: 'mohini-fro', password: 'password' },
    };

    const login = logins[role];
    if (!login) return;

    this.srv.logout();
    this.form.setValue(login);
    this.onSignIn();
  }

  async ngOnInit(): Promise<void> {
    this.isElectron = !!window.electronAPI;
    if (window.electronAPI?.getAppVersion) {
      this.appVersion = await window.electronAPI.getAppVersion();
    }
  }

  onSignIn() {
    this.tabs.clearTabs();
    this.srv.setsession('nm', '');
    this.srv.setsession('tkn', '');
    this.srv.setsession('id', '');
    this.srv.setsession('ini', '');
    this.auth.logout();
    const u = this.form.value.userName;
    if (!u) {
      this.srv.openDialog('Signin', 'w', 'Work email is required');
      return;
    }
    const p = this.form.value.password;
    if (!p) {
      this.srv.openDialog('Signin', 'w', 'Password is required');
      return;
    }

    this.auth.login(u, p).subscribe({
      next: (update) => {

        if (this.isElectron && update.updateRequired == 1 && typeof window !== 'undefined') {
          this.pendingUpdate = update;
        } else {
          this.srv.refreshUser();
          this.router.navigateByUrl(this.srv.getsession('r') || '/login');
        }
      },
      error: (err) => {
        this.srv.openDialog('Signin', 'e', err.message);
      },
    });
  }
}