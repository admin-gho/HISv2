import {
  ApplicationRef, createComponent, EnvironmentInjector, inject, Injectable, InjectionToken, Injector, TemplateRef, Type,
  ViewContainerRef,
} from '@angular/core';
import { Observable, ReplaySubject } from 'rxjs';
import { controlsIn, restoreFocus, trapTab } from './modal';

/** Data passed to a dialog component. */
export const GHO_DIALOG_DATA = new InjectionToken<any>('GHO_DIALOG_DATA');

export interface GhoDialogConfig<D = any> {
  data?: D;
  /** Extra class on the dialog box, e.g. for a side sheet. */
  panelClass?: string;
  width?: string; height?: string; maxWidth?: string; maxHeight?: string;
  /** Do not close on Esc or a click outside. */
  disableClose?: boolean;
  /** Close when the browser goes back / forward. Default true. */
  closeOnNavigation?: boolean;
  /** false = leave the focus on the dialog box instead of its first control. */
  autoFocus?: boolean;
  ariaLabel?: string;
  /** The content brings its own box (background, padding): draw none. */
  bare?: boolean;
}

export class GhoDialogRef<T = unknown, R = any> {
  componentInstance!: T;
  private readonly closed$ = new ReplaySubject<R | undefined>(1);
  private done = false;
  constructor(private readonly dispose: () => void) {}
  close(result?: R): void {
    if (this.done) return;
    this.done = true;
    this.dispose();
    this.closed$.next(result);
    this.closed$.complete();
  }
  afterClosed(): Observable<R | undefined> { return this.closed$.asObservable(); }
}

/**
 * Opens a component or a template as a modal dialog in the browser's top layer.
 *
 * It uses popover + a focus trap, so a message box or toast opened later is always drawn on top and stays usable.
 */
@Injectable({ providedIn: 'root' })
export class GhoDialog {
  private readonly app = inject(ApplicationRef);
  private readonly env = inject(EnvironmentInjector);

  open<T, D = any, R = any>(component: Type<T>, config: GhoDialogConfig<D> = {}): GhoDialogRef<T, R> {
    const box = this.box<T, R>(config, () => { this.app.detachView(view.hostView); view.destroy(); });
    const host = document.createElement('div');
    host.className = 'gho-dialog-host';
    box.el.appendChild(host);
    const view = createComponent(component, {
      hostElement: host,
      environmentInjector: this.env,
      elementInjector: Injector.create({
        parent: this.env,
        providers: [{ provide: GHO_DIALOG_DATA, useValue: config.data ?? null }, { provide: GhoDialogRef, useValue: box.ref }],
      }),
    });
    box.ref.componentInstance = view.instance;
    this.app.attachView(view.hostView);
    view.changeDetectorRef.detectChanges();
    box.show();
    return box.ref;
  }

  /** Same, for an <ng-template>; it stays part of the component that declares it. */
  openTemplate<R = any>(tpl: TemplateRef<unknown>, vcr: ViewContainerRef, config: GhoDialogConfig = {}): GhoDialogRef<unknown, R> {
    const box = this.box<unknown, R>(config, () => view.destroy());
    const view = vcr.createEmbeddedView(tpl);
    box.el.append(...view.rootNodes);
    view.detectChanges();
    box.show();
    return box.ref;
  }

  private box<T, R>(config: GhoDialogConfig, destroy: () => void) {
    const back = document.activeElement as HTMLElement | null;
    const layer = document.createElement('div');
    layer.className = 'gho-dialog-layer';
    layer.popover = 'manual';
    const el = document.createElement('div');
    el.className = `gho-dialog${config.bare ? ' bare' : ''} ${config.panelClass ?? ''}`.trim();
    el.tabIndex = -1;
    if (!config.bare) {
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', config.ariaLabel ?? 'Dialog');
    }
    for (const k of ['width', 'height', 'maxWidth', 'maxHeight'] as const) if (config[k]) el.style[k] = config[k]!;
    layer.appendChild(el);
    document.body.appendChild(layer);

    const leave = () => ref.close();
    const ref = new GhoDialogRef<T, R>(() => {
      removeEventListener('popstate', leave);
      restoreFocus(back, el);
      destroy();
      layer.remove();
    });
    if (config.closeOnNavigation !== false) addEventListener('popstate', leave);
    layer.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') trapTab(e, el);
      else if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); if (!config.disableClose) ref.close(); }
    });
    let downOutside = false;
    layer.addEventListener('pointerdown', (e) => { downOutside = e.target === layer; });
    layer.addEventListener('click', (e) => { if (downOutside && e.target === layer && !config.disableClose) ref.close(); });

    const show = () => {
      layer.showPopover();
      if (el.contains(document.activeElement)) return;
      const first = config.autoFocus === false ? null : el.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)') ?? controlsIn(el)[0];
      (first ?? el).focus();
    };
    return { el, ref, show };
  }
}
