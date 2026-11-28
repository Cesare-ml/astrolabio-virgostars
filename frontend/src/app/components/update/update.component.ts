import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';

import { Subject, Subscription, of } from 'rxjs';
import { catchError, finalize, takeUntil } from 'rxjs/operators';

import { UpdaterService, UpdateInfoResponse, DownloadStatus } from '../../services/updater.service';
import { calcEtaSeconds, formatBytes, formatEta, formatSpeed } from '../../utils/updater.utils';

type InstallState = 'idle' | 'running' | 'ok' | 'error';

@Component({
  selector: 'app-update',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatCardModule,
    MatDividerModule
  ],
  templateUrl: './update.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UpdateComponent implements OnInit, OnDestroy {
  info: UpdateInfoResponse | null = null;

  loadingInfo = false;
  actionBusy = false;

  download: DownloadStatus | null = null;
  downloadedLabel = '—';
  totalLabel = '—';
  speedLabel = '—';
  etaLabel = '—';

  installState: InstallState = 'idle';
  installMessage = '';
  installRaw: any | null = null;

  private destroy$ = new Subject<void>();
  private pollDownloadSub?: Subscription;
  private pollInstallSub?: Subscription;

  constructor(
    private updater: UpdaterService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.refreshInfo();
    this.startDownloadPolling();
  }

  ngOnDestroy(): void {
    this.stopDownloadPolling();
    this.stopInstallPolling();
    this.destroy$.next();
    this.destroy$.complete();
  }

  refreshInfo(): void {
    this.loadingInfo = true;
    this.cdr.markForCheck();

    this.updater.getInfo()
      .pipe(
        catchError((e) => of({
          ok: false,
          device: { model: '', channel: 'stable', display: null },
          currentVersion: '—',
          feedUrl: '',
          updateAvailable: false,
          compatible: true,
          blockedReason: null,
          latest: null,
          error: e?.error?.error || 'UPDATE_FEED_UNAVAILABLE',
          message: e?.error?.message || e?.message || 'Impossibile controllare gli aggiornamenti online.'
        } as UpdateInfoResponse)),
        finalize(() => {
          this.loadingInfo = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe((info) => {
        this.info = info;
        this.cdr.markForCheck();
      });
  }

  startDownload(): void {
    if (!this.info?.ok || !this.info.updateAvailable) return;

    this.actionBusy = true;
    this.cdr.markForCheck();

    this.updater.startDownload()
      .pipe(finalize(() => {
        this.actionBusy = false;
        this.cdr.markForCheck();
      }))
      .subscribe({
        next: () => this.startDownloadPolling(true),
        error: (e) => {
          this.download = {
            phase: 'error',
            version: this.info?.latest?.version || null,
            model: this.info?.device?.model || null,
            family: null,
            url: null,
            sha256: null,
            sizeBytes: null,
            partPath: null,
            tarPath: null,
            downloadedBytes: 0,
            totalBytes: null,
            percent: null,
            speedBps: null,
            message: 'Impossibile avviare il download.',
            error: this.apiError(e),
            ts: new Date().toISOString()
          };
          this.recomputeDownloadUI();
        }
      });
  }

  cancelDownload(): void {
    this.actionBusy = true;
    this.cdr.markForCheck();

    this.updater.cancelDownload()
      .pipe(finalize(() => {
        this.actionBusy = false;
        this.cdr.markForCheck();
      }))
      .subscribe({
        next: (resp) => {
          this.download = resp?.status ?? null;
          this.recomputeDownloadUI();
          this.cdr.markForCheck();
        },
        error: () => this.cdr.markForCheck()
      });
  }

  private startDownloadPolling(forceRestart = false): void {
    if (this.pollDownloadSub && !forceRestart) return;
    this.stopDownloadPolling();

    this.pollDownloadSub = this.updater.pollDownloadStatus(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe((st) => {
        this.download = st;
        this.recomputeDownloadUI();
        this.cdr.markForCheck();
      });
  }

  private stopDownloadPolling(): void {
    this.pollDownloadSub?.unsubscribe();
    this.pollDownloadSub = undefined;
  }

  private recomputeDownloadUI(): void {
    const st = this.download;
    if (!st) {
      this.downloadedLabel = '—';
      this.totalLabel = '—';
      this.speedLabel = '—';
      this.etaLabel = '—';
      return;
    }

    this.downloadedLabel = formatBytes(st.downloadedBytes);
    this.totalLabel = formatBytes(st.totalBytes ?? st.sizeBytes ?? null);
    this.speedLabel = formatSpeed(st.speedBps);

    const total = st.totalBytes ?? st.sizeBytes ?? null;
    this.etaLabel = formatEta(calcEtaSeconds(st.downloadedBytes, total, st.speedBps));
  }

  get canStartDownload(): boolean {
    return !!this.info?.ok && !!this.info.updateAvailable && this.info.compatible !== false && !this.actionBusy &&
      (!this.download || ['idle', 'error', 'downloaded'].includes(this.download.phase));
  }

  get canCancelDownload(): boolean {
    return !this.actionBusy && this.download?.phase === 'downloading';
  }

  get canInstall(): boolean {
    return !!this.download && this.download.phase === 'downloaded' && !this.actionBusy;
  }

  install(): void {
    if (!this.canInstall) return;

    this.actionBusy = true;
    this.installState = 'running';
    this.installMessage = 'Verifica del pacchetto e avvio installazione...';
    this.installRaw = null;
    this.cdr.markForCheck();

    this.updater.install()
      .pipe(finalize(() => {
        this.actionBusy = false;
        this.cdr.markForCheck();
      }))
      .subscribe({
        next: () => this.startInstallPolling(true),
        error: (e) => {
          this.installState = 'error';
          this.installMessage = this.apiError(e);
          this.cdr.markForCheck();
        }
      });
  }

  private startInstallPolling(forceRestart = false): void {
    if (this.pollInstallSub && !forceRestart) return;
    this.stopInstallPolling();

    this.installState = 'running';
    this.installMessage = 'Installazione in corso...';
    this.cdr.markForCheck();

    this.pollInstallSub = this.updater.pollInstallStatus(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe((st) => {
        this.installRaw = st;

        if (!st) {
          this.installState = 'running';
          this.installMessage = 'Installazione in corso...';
          this.cdr.markForCheck();
          return;
        }

        const state = String(st.state || '').toLowerCase();
        const message = String(st.message || '');

        if (state === 'ok') {
          this.installState = 'ok';
          this.installMessage = message || 'Aggiornamento completato.';
          this.stopInstallPolling();
          this.refreshInfo();
        } else if (state === 'error') {
          this.installState = 'error';
          this.installMessage = message || 'Errore durante aggiornamento.';
          this.stopInstallPolling();
        } else {
          this.installState = 'running';
          this.installMessage = message || 'Installazione in corso...';
        }

        this.cdr.markForCheck();
      });
  }

  private stopInstallPolling(): void {
    this.pollInstallSub?.unsubscribe();
    this.pollInstallSub = undefined;
  }

  private apiError(error: any): string {
    return error?.error?.message || error?.error?.error || error?.message || 'Operazione non riuscita.';
  }

  get feedError(): string {
    return this.info && !this.info.ok
      ? (this.info.message || this.info.error || 'Controllo aggiornamenti non disponibile.')
      : '';
  }

  get blockedReason(): string {
    return this.info?.blockedReason || '';
  }

  get latestVersion(): string {
    return this.info?.latest?.version || '—';
  }

  get currentVersion(): string {
    return this.info?.currentVersion || '—';
  }

  get notes(): string[] {
    return this.info?.latest?.notes || [];
  }

  get title(): string {
    return this.info?.latest?.title || 'Aggiornamento';
  }

  get publishedAt(): string {
    return this.info?.latest?.publishedAt || '';
  }

  get downloadPercent(): number {
    const p = this.download?.percent;
    return typeof p === 'number' ? p : 0;
  }

  get downloadPhaseLabel(): string {
    const ph = this.download?.phase || 'idle';
    switch (ph) {
      case 'downloading': return 'Download in corso';
      case 'verifying': return 'Verifica';
      case 'downloaded': return 'Scaricato';
      case 'error': return 'Errore';
      default: return 'Inattivo';
    }
  }
}
