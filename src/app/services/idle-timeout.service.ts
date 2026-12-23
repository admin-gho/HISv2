import { DestroyRef, Injectable, NgZone, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, fromEvent, merge, Observable, Subscription, timer } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';

const IDLE_TIMEOUT_MS = 60 * 30 * 1000; // 60=1 hour
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'] as const;

@Injectable({ providedIn: 'root' })
export class IdleTimeoutService {
  private readonly zone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private timerSub?: Subscription;
  private activitySub?: Subscription;
  private remainingSubject = new BehaviorSubject<number>(IDLE_TIMEOUT_MS);

  /** Call once, after the user is authenticated (e.g. in AppComponent or on login success). */

  start(): Observable<number> {

    this.stop();
    this.zone.runOutsideAngular(() => {
      this.resetTimer();
      const activity$ = merge(
        ...ACTIVITY_EVENTS.map(evt =>
          fromEvent(document, evt)
        )
      );

      this.activitySub = activity$.subscribe(() => {
        this.resetTimer();
        });

    });

    return this.remainingSubject.asObservable();
  }


  /*   start(): void {
      this.stop();
  
      // run outside Angular so mousemove/scroll don't trigger change detection on every event
      this.zone.runOutsideAngular(() => {
        this.resetTimer();
  
        const activity$ = merge(...ACTIVITY_EVENTS.map((evt) => fromEvent(document, evt)));
        this.activitySub = activity$.subscribe(() => this.resetTimer());
      });
  
      this.destroyRef.onDestroy(() => this.stop());
    } */

  /** Call on logout / route to login, so a stale timer doesn't fire later. */
  stop(): void {
    this.timerSub?.unsubscribe();
    this.activitySub?.unsubscribe();
  }

  private resetTimer(): void {
    this.timerSub?.unsubscribe();
    this.timerSub = timer(IDLE_TIMEOUT_MS).subscribe(() => {
      this.zone.run(() => this.onIdleTimeout());
    });
  }

  private onIdleTimeout(): void {
    this.stop();
    this.auth.logout?.();
    this.router.navigateByUrl('/login', { queryParams: { reason: 'idle' } } as any);
  }
}
