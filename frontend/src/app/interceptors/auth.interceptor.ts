import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, switchMap, filter, take} from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

import { environment } from '../../environments/environment';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

  constructor(private authService: AuthService) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Aggiungi il token alle richieste protette
    if (this.authService.needsToken(req.url)) {
      const accessToken = this.authService.getAccessToken();
      if (accessToken) {
        req = this.addAuthorizationHeader(req, accessToken);
      }
    }

    return next.handle(req).pipe(
      catchError((error) => {
        if (error.status === 401 && !req.url.includes('/auth/refresh-token') && req.url.includes(environment.apiVirgoStarsUrl)) {
          return this.handle401Error(req, next);
        }
        return throwError(error);
      })
    );
  }

  private addAuthorizationHeader(req: HttpRequest<any>, token: string): HttpRequest<any> {
    if(req.url.includes(environment.apiVirgoStarsUrl)) {
        
      return req.clone({
        setHeaders: {
          authorization: `Bearer ${token}`,
        },
      });
    }
    return req;
  }

  private handle401Error(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap((newToken) => {
          this.isRefreshing = false;
          this.refreshTokenSubject.next(newToken);
          return next.handle(this.addAuthorizationHeader(req, newToken));
        }),
        catchError((refreshError) => {
          this.isRefreshing = false;
          this.authService.forzaLogout();
          return throwError(refreshError);
        })
      );
    } else {
      return this.refreshTokenSubject.pipe(
        filter((token) => token !== null),
        take(1),
        switchMap((token) => next.handle(this.addAuthorizationHeader(req, token as string)))
      );
    }
  }
}
