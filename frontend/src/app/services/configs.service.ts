import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, Subject } from 'rxjs';
import { tap, map, debounceTime, switchMap } from 'rxjs/operators';

import { SettaggiAstrolabio, TemaLocalDB } from 'grafici-astrologici';
import { environment } from '../../environments/environment';

export interface Configs {
  settaggi: SettaggiAstrolabio;
  grafico: any;
  temaUtente: TemaLocalDB;
}

export interface DeviceInfo {
  deviceId: string | null;
  model: string | null;
  macAddress: string | null;
  einkConfigPresent: boolean;
}

export type EinkDisplayType = '6p' | '7.8p' | '13p3' | null;

export interface EinkConfig {
  display: EinkDisplayType;
  'b/n': boolean;
  VCOM_display: number | null;
  imgPaddingLeftPx: number;
  imgPaddingTopPx: number;
  imgScale: number;
  imgRotateDeg: number;
}

/**
 * Compatibility boundary for the historical renderer contract.
 *
 * Persistence/config files keep `transaturnini_se_congiunti` as the canonical
 * key. The current shared renderer still reads `transaturniniSeCongiunti`, so
 * the camelCase alias exists only on the in-memory frontend object.
 */
export function normalizeAstrolabioRendererSettings<T extends SettaggiAstrolabio>(settaggi: T): T {
  if (!settaggi || typeof settaggi !== 'object') return settaggi;
  const runtime: any = settaggi as any;

  if (typeof runtime.transaturnini_se_congiunti === 'boolean') {
    runtime.transaturniniSeCongiunti = runtime.transaturnini_se_congiunti;
  } else if (typeof runtime.transaturniniSeCongiunti === 'boolean') {
    runtime.transaturnini_se_congiunti = runtime.transaturniniSeCongiunti;
  }

  return settaggi;
}

/**
 * Build a persistence-safe copy. The legacy camelCase renderer alias must
 * never be written to settaggi.config.json.
 */
export function configsForPersistence(configs: Configs): Configs {
  const copy: any = JSON.parse(JSON.stringify(configs || {}));
  if (copy.settaggi && typeof copy.settaggi === 'object') {
    if (typeof copy.settaggi.transaturnini_se_congiunti !== 'boolean'
      && typeof copy.settaggi.transaturniniSeCongiunti === 'boolean') {
      copy.settaggi.transaturnini_se_congiunti = copy.settaggi.transaturniniSeCongiunti;
    }
    delete copy.settaggi.transaturniniSeCongiunti;
  }
  return copy as Configs;
}

function normalizeConfigsForRuntime(config: Configs): Configs {
  if (config?.settaggi) normalizeAstrolabioRendererSettings(config.settaggi);
  return config;
}

@Injectable({
  providedIn: 'root'
})
export class ConfigsService {
  private baseUrl = environment.apiAstrolabioUrl + '/configs';

  private configsSubject = new BehaviorSubject<Configs | null>(null);
  config$ = this.configsSubject.asObservable();

  private saveSubject = new Subject<Configs>();

  saving$ = new BehaviorSubject<boolean>(false);
  lastSaveOk$ = new BehaviorSubject<boolean | null>(null);

  private einkConfigSubject = new BehaviorSubject<EinkConfig | null | undefined>(undefined);
  einkConfig$ = this.einkConfigSubject.asObservable();

  private einkSaveSubject = new Subject<EinkConfig>();

  einkSaving$ = new BehaviorSubject<boolean>(false);
  einkLastSaveOk$ = new BehaviorSubject<boolean | null>(null);

  constructor(private http: HttpClient) {
    this.saveSubject.pipe(
      debounceTime(500),
      switchMap(config => {
        const runtimeConfig = normalizeConfigsForRuntime(config);
        const persistenceConfig = configsForPersistence(runtimeConfig);
        this.saving$.next(true);
        return this.http.post<{ message: string }>(this.baseUrl, persistenceConfig).pipe(
          tap({
            next: () => {
              this.configsSubject.next(runtimeConfig);
              this.saving$.next(false);
              this.lastSaveOk$.next(true);
            },
            error: () => {
              this.saving$.next(false);
              this.lastSaveOk$.next(false);
            }
          }),
          map(() => runtimeConfig)
        );
      })
    ).subscribe();

    this.einkSaveSubject.pipe(
      debounceTime(500),
      switchMap(config => {
        this.einkSaving$.next(true);
        return this.http.post<{ ok: boolean; config: EinkConfig }>(`${this.baseUrl}/eink`, config).pipe(
          tap({
            next: (res) => {
              this.einkConfigSubject.next(res.config);
              this.einkSaving$.next(false);
              this.einkLastSaveOk$.next(true);
            },
            error: () => {
              this.einkSaving$.next(false);
              this.einkLastSaveOk$.next(false);
            }
          }),
          map((res) => res.config)
        );
      })
    ).subscribe();
  }

  getConfigs(forceReload = false): Observable<Configs> {
    if (!forceReload && this.configsSubject.value) {
      return this.config$ as Observable<Configs>;
    }

    return this.http.get<Configs>(`${this.baseUrl}`).pipe(
      map(config => normalizeConfigsForRuntime(config)),
      tap(config => {
        config.temaUtente = new TemaLocalDB(config.temaUtente);
        this.configsSubject.next(config);
      })
    );
  }

  salvaConfigs(configs: Configs): Observable<Configs> {
    const runtimeConfig = normalizeConfigsForRuntime(configs);
    const persistenceConfig = configsForPersistence(runtimeConfig);
    return this.http.post<{ message: string }>(`${this.baseUrl}`, persistenceConfig).pipe(
      tap({
        next: () => {
          this.configsSubject.next(runtimeConfig);
          this.lastSaveOk$.next(true);
        },
        error: () => {
          this.lastSaveOk$.next(false);
        }
      }),
      map(() => runtimeConfig)
    );
  }

  salvaConfigsDebounced(configs: Configs): void {
    this.saveSubject.next(normalizeConfigsForRuntime(configs));
  }

  getDeviceInfo(): Observable<DeviceInfo> {
    return this.http.get<DeviceInfo>(`${this.baseUrl}/device-info`);
  }

  getEinkConfig(forceReload = false): Observable<EinkConfig | null> {
    if (!forceReload && this.einkConfigSubject.value !== undefined) {
      return this.einkConfig$ as Observable<EinkConfig | null>;
    }

    return this.http.get<EinkConfig | null>(`${this.baseUrl}/eink`).pipe(
      tap(config => {
        this.einkConfigSubject.next(config);
      })
    );
  }

  initEinkConfig(): Observable<EinkConfig> {
    return this.http.post<{ ok: boolean; config: EinkConfig }>(`${this.baseUrl}/eink/init`, {}).pipe(
      tap(res => {
        this.einkConfigSubject.next(res.config);
      }),
      map(res => res.config)
    );
  }

  saveEinkConfig(config: EinkConfig): Observable<EinkConfig> {
    return this.http.post<{ ok: boolean; config: EinkConfig }>(`${this.baseUrl}/eink`, config).pipe(
      tap(res => {
        this.einkConfigSubject.next(res.config);
        this.einkLastSaveOk$.next(true);
      }),
      map(res => res.config)
    );
  }

  saveEinkConfigDebounced(config: EinkConfig): void {
    this.einkSaveSubject.next(config);
  }
}