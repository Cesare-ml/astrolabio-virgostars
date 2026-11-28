import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, interval, map, shareReplay, startWith, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface TimeNowResponse {
  ok: boolean;
  data: {
    utcIso: string;
    unixMs: number;
    provider?: string;
  };
}

export interface TimeStatusResponse {
  ok: boolean;
  data: {
    systemUtcIso: string | null;
    systemUnixMs: number | null;
    timezone: string;
    ntpEnabled: boolean | null;
    ntpSynced: boolean | null;
    rtcDevice: string | null;
    rtcRaw: string | null;
    raw: Record<string, string>;
    provider?: string;
  };
  message?: string;
  error?: string;
}

export type TimeSyncState = 'synced' | 'drift' | 'error';

export interface LiveClockValue {
  utcIso: string;
  unixMs: number;
  utcText: string;
  localText: string;
  timeZone: string;
  offsetText: string;
  syncState: TimeSyncState;
  browserDeltaMs: number;
}

@Injectable({
  providedIn: 'root',
})
export class AstrolabioTimeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiAstrolabioUrl + '/time';

  getNow(): Observable<TimeNowResponse> {
    return this.http.get<TimeNowResponse>(`${this.baseUrl}/now`);
  }

  getStatus(): Observable<TimeStatusResponse> {
    return this.http.get<TimeStatusResponse>(`${this.baseUrl}/status`);
  }

  setManualUtc(utcIso: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/manual`, { utcIso });
  }

  setAutomaticTime(): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/auto`, {});
  }

  saveSystemToRtc(): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/save-rtc`, {});
  }

  formatUtc(utcIso: string, locale = 'it-IT'): string {
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(utcIso));
  }

  formatInTimeZone(utcIso: string, timeZone: string, locale = 'it-IT'): string {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(utcIso));
  }

  getUtcOffset(timeZone: string, date = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);

    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    return tzPart.replace('GMT', 'UTC');
  }

  private computeSyncState(driftMs: number): TimeSyncState {
    if (!Number.isFinite(driftMs)) return 'error';
    if (driftMs < 5000) return 'synced';
    if (driftMs < 60000) return 'drift';
    return 'error';
  }

  createLiveClock(timeZone: string, locale = 'it-IT'): Observable<LiveClockValue> {
    return this.getNow().pipe(
      switchMap((response) => {
        const serverUnixMs = response.data.unixMs;
        const clientUnixMs = Date.now();
        const baseOffsetMs = serverUnixMs - clientUnixMs;
        const browserDeltaMs = baseOffsetMs;
        console.log("serverUnixMs",serverUnixMs);
        console.log("clientUnixMs",clientUnixMs);
        console.log("browserDeltaMs",browserDeltaMs);

        return interval(1000).pipe(
          startWith(0),
          map(() => {
            const clientNowMs = Date.now();
            const unixMs = clientNowMs + baseOffsetMs;
            const utcIso = new Date(unixMs).toISOString();

            return {
              utcIso,
              unixMs,
              utcText: this.formatUtc(utcIso, locale),
              localText: this.formatInTimeZone(utcIso, timeZone, locale),
              timeZone,
              offsetText: this.getUtcOffset(timeZone, new Date(unixMs)),
              syncState: this.computeSyncState(Math.abs(browserDeltaMs)),
              browserDeltaMs,
            };
          })
        );
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }
}