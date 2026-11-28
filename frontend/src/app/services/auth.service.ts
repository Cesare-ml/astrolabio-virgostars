import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap, map } from 'rxjs/operators';

import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private accessTokenKey = 'access_token'; // Chiave per il localStorage

  private baseUrl = environment.apiVirgoStarsUrl+'/auth';


  constructor(private http: HttpClient, private router: Router) {}

  // Ottieni il token dal localStorage
  getAccessToken(): string | null {
    return localStorage.getItem(this.accessTokenKey);
  }

  // Imposta il token nel localStorage
  setAccessToken(token: string): void {
    localStorage.setItem(this.accessTokenKey, token);
  }

  // Rimuovi il token (logout)
  clearAccessToken(): void {
    console.log('rimuovo l\'access token');
    localStorage.removeItem(this.accessTokenKey);
  }

  // Verifica se l'utente è autenticato
  isAuthenticated(): boolean {
    //console.log('isAuthenticated',this.getAccessToken(),!!this.getAccessToken())
    return !!this.getAccessToken(); // Controlla se il token è presente
  }

  // Verifica se una richiesta richiede il token di accesso
  needsToken(url: string): boolean {
    const publicEndpoints = ['/auth/login', '/auth/register'];
    return !publicEndpoints.some((endpoint) => url.includes(endpoint));
  }

  login(credentials: { email: string; password: string }): Observable<any> {
    return this.http.post<{ accessToken: string }>(`${this.baseUrl}/login`, credentials, { withCredentials: true }).pipe(
      tap((response) => {
        this.setAccessToken(response.accessToken);
      })
    );
  }

  refreshToken(): Observable<string> {
    return this.http.post<{ accessToken: string }>(
      `${this.baseUrl}/refresh-token`, {}, 
      { withCredentials: true } // ← importante
    ).pipe(
      map(response => response.accessToken),
      tap((accessToken) => {
        this.setAccessToken(accessToken);
        //console.log('Access token refreshato', accessToken);
      })
    );
  }

  logout(): void {
    this.http.post<{ accessToken: string }>(
      `${this.baseUrl}/logout`, {}, 
      { withCredentials: true }
    ).subscribe(() => {
      console.log('logout effettuato');
      this.clearAccessToken(); // Cancella il token
      this.router.navigate(['/home']);
    });
  }
  forzaLogout(): void {
    this.clearAccessToken(); // Cancella il token
    this.router.navigate(['/login']);
  }

  checkEmail(email: string): Observable<{ exists: boolean }> {
    return this.http.post<{ exists: boolean }>(`${this.baseUrl}/check-email`, { email });
  }

  // Request Password Reset
  requestPasswordReset(email: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/request-password-reset`, { email });
  }

  // Reset Password
  resetPassword(token: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/reset-password`, { token, newPassword });
  }

  // Change Password
  changePassword(oldPassword: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/change-password`, {
      oldPassword,
      newPassword,
    });
  }
  // Register
  register(userData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/register`, userData);
  }

  // Verify Email
  verifyEmail(token: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/verify-email`, { params: { token } });
  }

  // Resend Verification Email
  resendVerification(email: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/resend-verification`, { email });
  }
}
