import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { RouteReuseStrategy } from '@angular/router';
import { routes } from './app.routes';
import { TabRouteReuseStrategy } from './layout/tab-route-reuse-strategy';

 //scribe
import { provideHttpClient } from '@angular/common/http';
//import { provideScribe } from './scribev2/scribe.config';

export const appConfig: ApplicationConfig = {
  providers: [
    //scribe
    provideHttpClient(),                                        // already in your app
    //provideScribe({ apiBase: 'https://ghoapps.com/scribeapi/' }),

    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: RouteReuseStrategy, useClass: TabRouteReuseStrategy }
  ]
};
