import { ActivatedRouteSnapshot, DetachedRouteHandle, RouteReuseStrategy } from '@angular/router';

/**
 * Caches each tab's routed component by its path instead of destroying it on
 * navigation, so switching tabs keeps form inputs, scroll position and loaded data.
 *
 * Only leaf pages are cached: the shell (a route with children), routes without a
 * component, the empty path and the login page are never kept, so a new login
 * always starts with a fresh shell and menu.
 */
export class TabRouteReuseStrategy implements RouteReuseStrategy {
  private handles = new Map<string, DetachedRouteHandle>();

  /** Never cached. */
  private static readonly SKIP = new Set(['', 'login', 'logout']);

  /** "patients", "/patients/", "/patients?x=1" → "patients" (same key as the tab path). */
  static key(path: string): string {
    return String(path ?? '').split('?')[0].split('#')[0].replace(/^\/+|\/+$/g, '');
  }

  /** Stable key from the route's full path, e.g. "patients" or "appointments/day". */
  private getKey(route: ActivatedRouteSnapshot): string {
    return route.pathFromRoot
      .map(r => r.url.map(segment => segment.path).join('/'))
      .filter(Boolean)
      .join('/');
  }

  private cacheable(route: ActivatedRouteSnapshot): boolean {
    if (!route.routeConfig?.component && !route.routeConfig?.loadComponent) return false;   // no page of its own
    if (route.routeConfig?.children?.length || route.routeConfig?.loadChildren) return false; // shell / layout
    return !TabRouteReuseStrategy.SKIP.has(this.getKey(route));
  }

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return this.cacheable(route);
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    const key = this.getKey(route);
    if (handle) this.handles.set(key, handle);
    else this.handles.delete(key);
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    return this.cacheable(route) && this.handles.has(this.getKey(route));
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    if (!this.cacheable(route)) return null;
    return this.handles.get(this.getKey(route)) ?? null;
  }

  /** Same route config = same page. */
  shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    return future.routeConfig === curr.routeConfig;
  }

  /** Tab closed: forget its page so reopening starts fresh. Accepts "/patients" or "patients". */
  clear(path: string): void {
    this.handles.delete(TabRouteReuseStrategy.key(path));
  }

  /** Logout: forget every page. */
  clearAll(): void {
    this.handles.clear();
  }
}
