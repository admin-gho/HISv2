import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { inject } from '@angular/core';
import { IdleTimeoutService } from './services/idle-timeout.service';
import { AuthService } from './core/auth/auth.service';


@Component({ selector: 'prx-root', standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
export class AppComponent implements OnInit {
  private readonly idle = inject(IdleTimeoutService);
  private readonly auth = inject(AuthService);
  remainingSeconds = 0;
  remainingTime = '';

  ngOnInit(): void {
    if (this.auth.isLoggedIn?.()) {
      this.idle.start().subscribe(seconds => {
        this.remainingSeconds = seconds;
        const minutes =Math.floor(seconds / 60);
        const secs =seconds % 60;
        this.remainingTime =`${minutes}:${secs.toString().padStart(2, '0')}`;
      });
    }
  }
}


