import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, interval, switchMap, startWith, catchError, of } from 'rxjs';
import { environment } from '../../environments/environment';

export type DownloadPhase = 'idle' | 'downloading' | 'verifying' | 'downloaded' | 'error';

export interface UpdateInfoResponse {
  ok: boolean;
  device: { model: string; channel: string; display: string | null };
  currentVersion: string;
  feedUrl: string;
  updateAvailable: boolean;
  compatible?: boolean;
  blockedReason?: string | null;
  latest: null | {
    version: string;
    publishedAt?: string;
    title?: string;
    notes?: string[];
    mandatory?: boolean;
    minSupportedVersion?: string;
    asset: { url: string; sha256: string; sizeBytes?: number; file?: string; arch?: string };
  };
  error?: string;
  message?: string;
}

export interface DownloadStatus {
  phase: DownloadPhase;
  version: string | null;
  model: string | null;
  family: string | null;
  url: string | null;
  sha256: string | null;
  sizeBytes: number | null;
  partPath: string | null;
  tarPath: string | null;
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  speedBps: number | null;
  message: string;
  error: string | null;
  ts: string;
}

export interface DownloadStatusResponse {
  ok: boolean;
  status: DownloadStatus;
}

@Injectable({ providedIn: 'root' })
export class UpdaterService {
  private readonly base = environment.apiAstrolabioUrl;
  private readonly downloadStatus$ = new BehaviorSubject<DownloadStatus | null>(null);

  constructor(private http: HttpClient) {}

  getInfo(): Observable<UpdateInfoResponse> {
    return this.http.get<UpdateInfoResponse>(`${this.base}/update/info`);
  }

  startDownload(): Observable<{ ok: boolean; started?: boolean; status?: DownloadStatus; message?: string; error?: string }> {
    return this.http.post<any>(`${this.base}/update/download/start`, {});
  }

  cancelDownload(): Observable<DownloadStatusResponse> {
    return this.http.post<DownloadStatusResponse>(`${this.base}/update/download/cancel`, {});
  }

  fetchDownloadStatus(): Observable<DownloadStatusResponse> {
    return this.http.get<DownloadStatusResponse>(`${this.base}/update/download/status`);
  }

  pollDownloadStatus(ms = 1000): Observable<DownloadStatus | null> {
    return interval(ms).pipe(
      startWith(0),
      switchMap(() =>
        this.fetchDownloadStatus().pipe(
          catchError(() => of(null as any))
        )
      ),
      switchMap((resp) => {
        if (!resp || !resp.ok) return of(null);
        this.downloadStatus$.next(resp.status);
        return of(resp.status);
      })
    );
  }

  getDownloadStatusStream(): Observable<DownloadStatus | null> {
    return this.downloadStatus$.asObservable();
  }

  install(): Observable<{ ok: boolean; message?: string; error?: string }> {
    return this.http.post<any>(`${this.base}/update/install`, {});
  }

  installStatus(): Observable<{ ok: boolean; status: any | null; currentVersion?: string; error?: string }> {
    return this.http.get<any>(`${this.base}/update/install/status`);
  }

  pollInstallStatus(ms = 1000): Observable<any | null> {
    return interval(ms).pipe(
      startWith(0),
      switchMap(() => this.installStatus().pipe(catchError(() => of(null)))),
      switchMap((resp) => {
        if (!resp || !resp.ok) return of(null);
        return of(resp.status);
      })
    );
  }
}
