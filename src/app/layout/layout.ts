
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';

import {
  NavigationEnd,
  Router,
  RouteReuseStrategy,
  RouterOutlet,
} from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { GHOSearchInput } from '../core/controls/search/search-input.component';
import { GHOService } from '../services/ghosrvs';
import { AppTab, DEFAULT_TAB_ID, TabsService } from './tabs.service';
import { TabBarComponent } from './tab-bar.component';
import { TabRouteReuseStrategy } from './tab-route-reuse-strategy';
import { SideMenuComponent } from './menu';
import { MessageCenterComponent } from '../features/message/components/message-center/message-center';
import { GhoIcon } from '../core/controls/ui/icon';
import { GhoMenu } from '../core/controls/ui/menu';


@Component({
  standalone: true,
  selector: 'prx-shell',

  imports: [RouterOutlet, GhoIcon, GHOSearchInput, TabBarComponent, SideMenuComponent, MessageCenterComponent, GhoMenu],

  templateUrl: './layout.html',

  styleUrl: './layout.scss',
})


export class ShellComponent implements OnInit, OnDestroy {
  srv = inject(GHOService);
  tabs = inject(TabsService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private reuseStrategy = inject(RouteReuseStrategy) as TabRouteReuseStrategy;
  private routeSub?: Subscription;

  /** Role without quotes / spaces, upper case: 'A', 'D', 'R' … (re-read after each login). */
  userType = computed(() => {
    this.srv.loginStamp();
    return String(this.srv.getsession('rol') ?? '').replace(/["\s]/g, '').toUpperCase();
  });

  user = computed(() => {
    this.srv.loginStamp();
    return { name: this.srv.getsession('n') ?? '', role: this.userType() };
  });

  /** Path of the open tab, so the side menu highlights the matching item. */
  activePath = computed(() => {
    const t = this.tabs.activeTab();
    return t ? this.pathOf(t) : '';
  });

  private readonly tabletQuery = globalThis.matchMedia?.('(min-width: 768px)');
  private readonly desktopQuery = globalThis.matchMedia?.('(min-width: 1024px)');
  private readonly size = signal(this.readSize());
  private readonly onResize = () => this.size.set(this.readSize());
  private readSize() { return this.desktopQuery?.matches ?? true ? 2 : this.tabletQuery?.matches ? 1 : 0; }

  /**
   * Main menu by role:
   *   'pinned' - A: icons and text always visible
   *   'rail'   - D, R: large icons always visible, text on mouse over (or keyboard focus)
   *   'popup'  - other roles, and small screens where the menu would cover the page: opens from the menu button
   */
  menuMode = computed<'pinned' | 'rail' | 'popup'>(() => {
    const role = this.userType();
    if (role === 'A' && this.size() === 2) return 'pinned';
    if ((role === 'D' || role === 'R') && this.size() >= 1) return 'rail';
    return 'popup';
  });
  showMessages = computed(() => this.userType() === 'A' || this.userType() === 'D');

  logoUrl = computed(() => { this.srv.loginStamp(); return this.srv.getsession('logoUrl') || ''; });
  tenantName = computed(() => { this.srv.loginStamp(); return this.srv.getsession('tenantName') || 'Hospital Management System'; });

  isDashboard = false;

  ngOnInit(): void {
    this.tabletQuery?.addEventListener('change', this.onResize);
    this.desktopQuery?.addEventListener('change', this.onResize);
    if (!this.auth.isLoggedIn()) {
      this.reuseStrategy.clearAll();
      this.router.navigateByUrl('/login');
      return;
    }

    this.tabs.refreshDefault();          // Dashboard tab → this user's home page
    this.syncTabForPath(this.router.url);
    this.routeSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => this.syncTabForPath(event.urlAfterRedirects));
  }

  ngOnDestroy(): void {
    this.tabletQuery?.removeEventListener('change', this.onResize);
    this.desktopQuery?.removeEventListener('change', this.onResize);
    this.routeSub?.unsubscribe();
  }

  logout(): void {
    this.tabs.clearTabs();
    this.reuseStrategy.clearAll();
    sessionStorage.clear();
    localStorage.clear();
    this.auth.logout();
    this.router.navigateByUrl('/login').then(() => this.reuseStrategy.clearAll());
  }

  openProfile(): void {
    this.router.navigateByUrl('/profile');
  }

  onMenuItem(item: any, drawer: HTMLElement): void {
    if (this.menuMode() === 'popup') drawer.hidePopover();
    this.onNavClick(item);
  }

  /** Side menu item → open (or switch to) its tab. */
  onNavClick(item: any, event?: Event): void {
    event?.preventDefault();
    const path = this.normalizePath(item?.['path'] ?? '');
    if (!path) return;

    this.tabs.addTab({ id: path, label: item['label'], path, icon: item['icon'] });
    this.router.navigateByUrl(this.toRouterUrl(path));
  }

  onTabClick(tab: AppTab): void {
    this.tabs.setActive(tab.id);
    this.router.navigateByUrl(this.toRouterUrl(this.pathOf(tab)));
  }

  onTabClose(tab: AppTab): void {
    const wasActive = this.tabs.activeTabId() === tab.id;
    const closedPath = this.pathOf(tab);
    this.tabs.removeTab(tab.id);
    if (!wasActive) {                    // background tab: already cached, forget it and stay here
      this.reuseStrategy.clear(closedPath);
      return;
    }

    // open tab: leave it first (leaving caches it), then forget it so reopening starts fresh
    const next = this.tabs.activeTab();
    this.router.navigateByUrl(this.toRouterUrl(next ? this.pathOf(next) : this.tabs.homePath()))
      .finally(() => this.reuseStrategy.clear(closedPath));
  }

  /** Dashboard tab always goes to the current user's home page. */
  private pathOf(tab: AppTab): string {
    return tab.id === DEFAULT_TAB_ID ? this.tabs.homePath() : tab.path;
  }

  /** Keep the tab bar in step with the URL (back / forward, links inside pages). */
  private syncTabForPath(url: string): void {
    const path = this.normalizePath(url);
    const home = this.tabs.homePath();
    const sessionHome = this.normalizePath(String(this.srv.getsession('r') ?? '').replace(/["']/g, ''));
    this.isDashboard = !path || path === home || path === sessionHome || path === DEFAULT_TAB_ID;

    if (!path || path === 'login') return;
    if (this.isDashboard) {                // home page = the Dashboard tab, never a second tab
      this.tabs.setActive(DEFAULT_TAB_ID);
      return;
    }

    let match = this.tabs.tabs().find(tab => this.normalizePath(tab.path) === path);
    if (!match) {
      const lastSegment = path.split('/').filter(Boolean).pop() ?? path;
      const label = lastSegment.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      match = { id: path, label, path, icon: '' };
      this.tabs.addTab(match);
    }
    this.tabs.setActive(match.id);
  }

  private normalizePath(url: string): string {
    return TabRouteReuseStrategy.key(url);
  }

  private toRouterUrl(path: string): string {
    const p = this.normalizePath(path);
    return p ? `/${p}` : '/';
  }
}
