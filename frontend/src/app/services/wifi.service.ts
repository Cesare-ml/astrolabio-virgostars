import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class WifiService {

  private http = inject(HttpClient);
  private serverUrl = environment.apiAstrolabioUrl;

  getStatus() {
    return this.http.get<any>(`${this.serverUrl}/wifi/status`);
  }

  getCredentials() {
    return this.http.get<any>(`${this.serverUrl}/wifi/credentials`);
  }

  startScan() {
    return this.http.post<any>(`${this.serverUrl}/wifi/scan`, {});
  }

  getScanResult() {
    return this.http.get<any>(`${this.serverUrl}/wifi/scan-result`);
  }

  connect(ssid: string, password: string) {
    return this.http.post<any>(`${this.serverUrl}/wifi/connect`, {
      ssid,
      password
    });
  }

  forgetClient() {
    return this.http.post<any>(`${this.serverUrl}/wifi/forget-client`, {});
  }

  setHotspotPassword(password: string) {
    return this.http.post<any>(`${this.serverUrl}/wifi/set-pass`, {
      password
    });
  }

  factoryReset() {
    return this.http.post<any>(`${this.serverUrl}/wifi/factory-reset`, {});
  }

}