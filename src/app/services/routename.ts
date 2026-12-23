import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class RouteNameService {
  private router = inject(Router);

  /** Reactive: updates on every navigation */
  readonly routeName = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      startWith(null),
      map(() => this.getRouteName())
    ),
    { initialValue: '' }
  );

  /** On demand: current value right now */
  getRouteName(): string {
    const r = this.deepest();
    return r.data['name'] ?? r.routeConfig?.path ?? '';
  }

  get url(): string {
    return this.router.url;                   
  }

  get params(): Record<string, string> {
    return this.deepest().params;              
  }

  private deepest(): ActivatedRouteSnapshot {
    let r = this.router.routerState.snapshot.root;
    while (r.firstChild) r = r.firstChild;
    return r;
  }
}