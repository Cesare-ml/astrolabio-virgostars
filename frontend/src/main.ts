// --- Safari / iOS Polyfill per requestIdleCallback ---
if (typeof window.requestIdleCallback === 'undefined') {
  (window as any).requestIdleCallback = function (cb: any) {
    return window.setTimeout(() => {
      const start = Date.now();
      cb({
        didTimeout: false,
        timeRemaining: () => Math.max(0, 50 - (Date.now() - start)),
      });
    }, 1);
  };
}

if (typeof window.cancelIdleCallback === 'undefined') {
  (window as any).cancelIdleCallback = function (id: number) {
    clearTimeout(id);
  };
}
// ------------------------------------------------------


import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
