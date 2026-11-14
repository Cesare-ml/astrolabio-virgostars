import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling  } from '@angular/router';
import { provideHttpClient, HTTP_INTERCEPTORS, withInterceptorsFromDi  } from '@angular/common/http';

import { AuthInterceptor } from './interceptors/auth.interceptor'; // Importa l'interceptor

import { routes } from './app.routes';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptorsFromDi()
    ), // Aggiungi questa linea
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'top', // <-- resetta sempre a (0,0)
        anchorScrolling: 'enabled'        // opzionale: gestisce link con #id
      })
    ),
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor, // Usa l'interceptor per tutte le richieste HTTP
      multi: true // Impostato su true per aggiungere questo interceptor alla lista degli interceptors
    }, provideAnimationsAsync()
  ]
};
