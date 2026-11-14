import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpEventType } from '@angular/common/http';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';

import { Subject, Subscription, of } from 'rxjs';
import { take, catchError, finalize, takeUntil } from 'rxjs/operators';

import {
  ManualUpdaterService,
  ManualUpdateInfoResponse,
  UploadedPackageValidation,
  InstallStatusResponse
} from '../../services/manual-updater.service';
import { formatBytes } from '../../utils/updater.utils';

type InstallState = 'idle' | 'running' | 'ok' | 'error';

@Component({
  selector: 'app-manual-update',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatCardModule,
    MatDividerModule
  ],
  templateUrl: './manual-update.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ManualUpdateComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  info: ManualUpdateInfoResponse | null = null;

  loadingInfo = false;
  actionBusy = false;

  selectedFile: File | null = null;
  selectedFileName = '';
  selectedFileSizeLabel = '—';

  uploading = false;
  uploadPercent: number | null = null;
  uploadError = '';

  uploadedPackageId: string | null = null;

  validationTried = false;
  validationOk = false;
  validationMessage = '';
  packageInfo: UploadedPackageValidation['package'] | null = null;

  installState: InstallState = 'idle';
  installMessage = '';
  installRaw: any | null = null;

  installProgress = 0;
  installPhaseLabel = 'In attesa';
  installWarning = '';
  waitingForReconnect = false;
  reconnectChecks = 0;
  installSession: any | null = null;

  private destroy$ = new Subject<void>();
  private pollInstallSub?: Subscription;
  private fakeProgressTimer?: any;

  constructor(
    private updater: ManualUpdaterService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.refreshInfo();
    this.startInstallPolling();
  }

  ngOnDestroy(): void {
    this.stopInstallPolling();
    this.stopFakeProgress();
    this.destroy$.next();
    this.destroy$.complete();
  }

  private isSuccessState(state: string, phase: string, message: string): boolean {
    const s = String(state || '').toLowerCase();
    const p = String(phase || '').toLowerCase();
    const m = String(message || '').toLowerCase();

    return (
      (s === 'ok' && p === 'success') ||
      (s === 'ok' && (
        m.includes('aggiornamento completato con successo') ||
        m.includes('aggiornamento completato')
      ))
    );
  }

  private isErrorState(state: string): boolean {
    return String(state || '').toLowerCase() === 'error';
  }

  private isReconnectPhase(phase: string, message: string): boolean {
    const p = String(phase || '').toLowerCase();
    const m = String(message || '').toLowerCase();

    return (
      p === 'rebooting' ||
      p === 'post_boot_verifying' ||
      m.includes('riavvio del dispositivo') ||
      m.includes('verifica stabilità del sistema dopo riavvio')
    );
  }

  private mapInstallStatus(
    message: string,
    state: InstallState,
    phase?: string
  ): { progress: number; label: string } {
    const m = String(message || '').toLowerCase();
    const p = String(phase || '').toLowerCase();

    if (this.isSuccessState(state, p, message)) {
      return { progress: 100, label: 'Aggiornamento completato' };
    }

    if (state === 'error') {
      return {
        progress: this.installProgress || 95,
        label: 'Errore durante aggiornamento'
      };
    }

    if (p === 'starting' || m.includes('preparazione aggiornamento') || m.includes('verifica sha256')) {
      return { progress: 15, label: 'Preparazione aggiornamento' };
    }

    if (
      p === 'installing' ||
      m.includes('estrazione in staging') ||
      m.includes('validazione release') ||
      m.includes('stop servizi') ||
      m.includes('installazione release') ||
      m.includes('fix permessi') ||
      m.includes('switch atomico') ||
      m.includes('start servizi') ||
      m.includes('healthcheck backend') ||
      m.includes('healthcheck ui')
    ) {
      return { progress: 60, label: 'Installazione aggiornamento' };
    }

    if (p === 'rebooting') {
      return { progress: 95, label: 'Riavvio del dispositivo' };
    }

    if (p === 'post_boot_verifying') {
      return { progress: 95, label: 'Verifica finale' };
    }

    if (p === 'rollback' || m.includes('rollback') || m.includes('ripristino versione precedente')) {
      return { progress: this.installProgress || 80, label: 'Ripristino versione precedente' };
    }

    return { progress: Math.max(this.installProgress || 5, 5), label: 'Aggiornamento in corso' };
  }

  private computeTimedProgress(session: any, currentProgress: number): number {
    const startedAt = session?.startedAt ? new Date(session.startedAt).getTime() : 0;
    const minutes = Number(session?.estimatedInstallMinutes || 10);

    if (!startedAt || minutes <= 0) {
      return currentProgress;
    }

    const elapsed = Date.now() - startedAt;
    const total = minutes * 60 * 1000;

    const timed = Math.min(95, Math.max(5, Math.round((elapsed / total) * 95)));
    return Math.max(currentProgress, timed);
  }

  private startFakeProgress(): void {
    this.stopFakeProgress();

    this.fakeProgressTimer = setInterval(() => {
      if (this.installState !== 'running') return;

      if (this.installProgress < 95) {
        this.installProgress = Math.min(this.installProgress + 1, 95);
        this.cdr.markForCheck();
      }
    }, 6000);
  }

  private stopFakeProgress(): void {
    if (this.fakeProgressTimer) {
      clearInterval(this.fakeProgressTimer);
      this.fakeProgressTimer = undefined;
    }
  }

  refreshInfo(): void {
    this.loadingInfo = true;
    this.cdr.markForCheck();

    this.updater.getInfo()
      .pipe(
        catchError((e) => of({
          ok: false,
          device: { model: '', channel: 'offline', display: null },
          currentVersion: '0.0.0',
          error: String(e?.message || e)
        } as ManualUpdateInfoResponse)),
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

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;

    this.resetValidationState();

    if (!file) {
      this.selectedFile = null;
      this.selectedFileName = '';
      this.selectedFileSizeLabel = '—';
      this.cdr.markForCheck();
      return;
    }

    this.selectedFile = file;
    this.selectedFileName = file.name;
    this.selectedFileSizeLabel = formatBytes(file.size);
    this.uploadError = '';
    this.cdr.markForCheck();
  }

  resetSelectedFile(): void {
    if (this.actionBusy || this.uploading) return;

    this.selectedFile = null;
    this.selectedFileName = '';
    this.selectedFileSizeLabel = '—';
    this.uploadError = '';
    this.uploadPercent = null;
    this.uploadedPackageId = null;
    this.resetValidationState();

    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = '';
    }

    this.cdr.markForCheck();
  }

  private resetValidationState(): void {
    this.validationTried = false;
    this.validationOk = false;
    this.validationMessage = '';
    this.packageInfo = null;
    this.uploadedPackageId = null;

    this.installState = 'idle';
    this.installMessage = '';
    this.installRaw = null;
    this.installProgress = 0;
    this.installPhaseLabel = 'In attesa';
    this.installWarning = '';
    this.waitingForReconnect = false;
    this.installSession = null;

    this.stopFakeProgress();
    this.stopInstallPolling();
  }

  get canUploadAndValidate(): boolean {
    return !!this.selectedFile && !this.actionBusy && !this.uploading;
  }

  uploadAndValidate(): void {
    if (!this.selectedFile || this.actionBusy || this.uploading) return;

    this.actionBusy = true;
    this.uploading = true;
    this.uploadPercent = 0;
    this.uploadError = '';
    this.resetValidationState();
    this.cdr.markForCheck();

    this.updater.uploadPackage(this.selectedFile)
      .pipe(
        finalize(() => {
          this.actionBusy = false;
          this.uploading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (event: any) => {
          if (event.type === HttpEventType.UploadProgress) {
            if (event.total) {
              this.uploadPercent = Math.round((event.loaded / event.total) * 100);
            } else {
              this.uploadPercent = null;
            }
            this.cdr.markForCheck();
            return;
          }

          if (event.type === HttpEventType.Response) {
            const body = event.body;

            if (!body?.ok || !body?.uploadId) {
              this.uploadError = body?.error || 'Upload non riuscito.';
              this.cdr.markForCheck();
              return;
            }

            this.uploadedPackageId = body.uploadId;
            this.validateUploadedPackage(body.uploadId);
          }
        },
        error: (err) => {
          this.uploadError = err?.error?.error || err?.message || 'Errore durante caricamento.';
          this.cdr.markForCheck();
        }
      });
  }

  private validateUploadedPackage(uploadId: string): void {
    this.actionBusy = true;
    this.validationTried = true;
    this.validationOk = false;
    this.validationMessage = 'Verifica pacchetto in corso...';
    this.packageInfo = null;
    this.cdr.markForCheck();

    this.updater.validateUploadedPackage(uploadId)
      .pipe(
        finalize(() => {
          this.actionBusy = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (resp) => {
          this.validationOk = !!resp?.ok && !!resp?.valid;
          this.validationMessage =
            resp?.message ||
            (this.validationOk
              ? 'Pacchetto verificato correttamente.'
              : 'Pacchetto non valido.');

          this.packageInfo = resp?.package || null;

          if (!this.validationOk) {
            this.uploadedPackageId = null;
          }

          this.cdr.markForCheck();
        },
        error: (err) => {
          this.validationOk = false;
          this.validationMessage =
            err?.error?.error || err?.message || 'Errore durante la verifica del pacchetto.';
          this.packageInfo = null;
          this.uploadedPackageId = null;
          this.cdr.markForCheck();
        }
      });
  }

  get canInstall(): boolean {
    return !!this.uploadedPackageId && this.validationOk && !this.actionBusy && this.installState !== 'running';
  }

  install(): void {
    if (!this.canInstall || !this.uploadedPackageId) return;

    this.actionBusy = true;
    this.installState = 'running';
    this.installProgress = 5;
    this.installPhaseLabel = 'Avvio aggiornamento';
    this.installMessage = 'Preparazione installazione...';
    this.installWarning = 'Non spegnere e non scollegare l’Astrolabio durante l’aggiornamento.';
    this.waitingForReconnect = false;
    this.installRaw = null;
    this.startFakeProgress();
    this.cdr.markForCheck();

    this.updater.installUploadedPackage(this.uploadedPackageId)
      .pipe(
        finalize(() => {
          this.actionBusy = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.startInstallPolling(true);
        },
        error: (err) => {
          const msg =
            err?.error?.error ||
            err?.error?.message ||
            err?.message ||
            '';

          this.installState = 'running';
          this.installProgress = Math.max(this.installProgress, 5);
          this.installPhaseLabel = 'Avvio aggiornamento';
          this.installMessage = msg || 'Avvio aggiornamento in corso...';
          this.installWarning = 'Non spegnere e non scollegare l’Astrolabio durante l’aggiornamento.';
          this.waitingForReconnect = true;

          this.startInstallPolling(true);
          this.cdr.markForCheck();
        }
      });
  }

  private checkRecoveredVersion(finalMessage?: string): void {
    this.updater.getInfo()
      .pipe(take(1))
      .subscribe({
        next: (resp) => {
          this.info = resp;
          this.installMessage = resp?.currentVersion
            ? `L’Astrolabio è stato aggiornato alla versione ${resp.currentVersion}.`
            : (finalMessage || this.installMessage || 'Aggiornamento completato con successo.');
          this.cdr.markForCheck();
        },
        error: () => {}
      });
  }

  private startInstallPolling(forceRestart = false): void {
    if (this.pollInstallSub && !forceRestart) return;
    this.stopInstallPolling();

    this.pollInstallSub = this.updater.pollInstallStatus(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe((resp: InstallStatusResponse | null) => {
        this.installRaw = resp?.status || null;
        this.installSession = resp?.session || null;

        if (!resp || !resp.ok) {
          if (this.installState === 'running' || this.waitingForReconnect) {
            this.waitingForReconnect = true;
            this.installState = 'running';
            this.installProgress = Math.max(this.installProgress, 95);
            this.installPhaseLabel = 'Riavvio del dispositivo';
            this.installMessage = 'Connessione temporaneamente non disponibile. Attendo che l’Astrolabio torni operativo...';
            this.installWarning = 'Non spegnere e non scollegare l’Astrolabio durante l’aggiornamento.';
            this.cdr.markForCheck();
          }
          return;
        }

        const st = resp.status;
        if (!st) {
          this.cdr.markForCheck();
          return;
        }

        const state = String(st.state || '').toLowerCase() as InstallState;
        const phase = String(st.phase || this.installSession?.phase || '').toLowerCase();
        const message = String(st.message || '');

        const mapped = this.mapInstallStatus(message, state, phase);

        let nextProgress = mapped.progress;
        if (this.installSession && state === 'running' && phase !== 'rebooting' && phase !== 'post_boot_verifying') {
          nextProgress = this.computeTimedProgress(this.installSession, nextProgress);
        }

        this.installProgress = nextProgress;

        if (this.isErrorState(state)) {
          this.waitingForReconnect = false;
          this.installState = 'error';
          this.installPhaseLabel = mapped.label;
          this.installMessage = message || 'Errore durante aggiornamento.';
          this.installWarning = '';
          this.stopFakeProgress();
          this.cdr.markForCheck();
          return;
        }

        if (this.isSuccessState(state, phase, message)) {
          this.waitingForReconnect = false;
          this.installState = 'ok';
          this.installProgress = 100;
          this.installPhaseLabel = 'Aggiornamento completato';
          this.installMessage = resp.currentVersion
            ? `L’Astrolabio è stato aggiornato alla versione ${resp.currentVersion}.`
            : (message || 'Aggiornamento completato con successo.');
          this.installWarning = '';

          this.uploadedPackageId = null;
          this.validationOk = false;
          this.validationTried = false;

          this.stopFakeProgress();
          this.checkRecoveredVersion(message);
          this.cdr.markForCheck();
          return;
        }

        this.installState = 'running';
        this.installPhaseLabel = mapped.label;
        this.installMessage = message || mapped.label;
        this.installWarning = 'Non spegnere e non scollegare l’Astrolabio durante l’aggiornamento.';
        this.waitingForReconnect = this.isReconnectPhase(phase, message);

        this.cdr.markForCheck();
      });
  }

  private stopInstallPolling(): void {
    if (this.pollInstallSub) {
      this.pollInstallSub.unsubscribe();
      this.pollInstallSub = undefined;
    }
  }

  get currentVersion(): string {
    return this.info?.currentVersion || '—';
  }
}