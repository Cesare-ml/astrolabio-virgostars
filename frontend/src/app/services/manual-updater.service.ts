import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpEvent,
  HttpRequest
} from '@angular/common/http';
import { Observable, interval, of } from 'rxjs';
import { catchError, startWith, switchMap } from 'rxjs/operators';

export interface ManualUpdateInfoResponse {
  ok: boolean;
  device: {
    model: string;
    channel: string;
    display: string | null;
  };
  currentVersion: string;
  error?: string;
}

export interface ManualUpdatePackageInfo {
  version?: string;
  title?: string;
  publishedAt?: string;
  notes?: string[];
  model?: string;
  channel?: string;
  mandatory?: boolean;
  minSupportedVersion?: string;
  estimatedInstallMinutes?: number | null;
}

export interface UploadedPackageValidation {
  ok: boolean;
  valid: boolean;
  message?: string;
  error?: string;
  package?: ManualUpdatePackageInfo | null;
}

export interface InstallSessionInfo {
  startedAt: string;
  targetVersion: string;
  estimatedInstallMinutes: number;
  phase: string;
  expectedReboot: boolean;
  finished?: boolean;
  cleanedUpload?: boolean;
  finishedAt?: string;
  updatedAt?: string;
}

export interface InstallStatusResponse {
  ok: boolean;
  status: {
    state?: 'running' | 'ok' | 'error';
    message?: string;
    phase?: string;
    ts?: string;
  } | null;
  session?: InstallSessionInfo | null;
  currentVersion?: string;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class ManualUpdaterService {
  private http = inject(HttpClient);
  private readonly base = '/api';

  getInfo(): Observable<ManualUpdateInfoResponse> {
    return this.http.get<ManualUpdateInfoResponse>(`${this.base}/manual-update/info`);
  }

  uploadPackage(file: File): Observable<HttpEvent<any>> {
    const formData = new FormData();
    formData.append('file', file);

    const req = new HttpRequest(
      'POST',
      `${this.base}/manual-update/upload`,
      formData,
      {
        reportProgress: true
      }
    );

    return this.http.request(req);
  }

  validateUploadedPackage(uploadId: string): Observable<UploadedPackageValidation> {
    return this.http.post<UploadedPackageValidation>(`${this.base}/manual-update/validate`, { uploadId });
  }

  installUploadedPackage(uploadId: string): Observable<{ ok: boolean; message?: string; error?: string }> {
    return this.http.post<{ ok: boolean; message?: string; error?: string }>(
      `${this.base}/manual-update/install`,
      { uploadId }
    );
  }

  installStatus(): Observable<InstallStatusResponse> {
    return this.http.get<InstallStatusResponse>(`${this.base}/manual-update/install/status`);
  }

  pollInstallStatus(ms = 1000): Observable<InstallStatusResponse | null> {
    return interval(ms).pipe(
      startWith(0),
      switchMap(() => this.installStatus().pipe(catchError(() => of(null))))
    );
  }
}