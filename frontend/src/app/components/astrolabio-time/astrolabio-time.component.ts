import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';

import {
  AstrolabioTimeService,
  LiveClockValue,
  TimeStatusResponse,
} from '../../services/astrolabio-time.service';

type BusyState = 'idle' | 'loading' | 'auto' | 'saveRtc' | 'manual';

@Component({
  selector: 'app-astrolabio-time',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
    MatProgressBarModule,
    MatChipsModule,
    MatDividerModule,
  ],
  templateUrl: './astrolabio-time.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AstrolabioTimeComponent implements OnInit, OnDestroy {
  private readonly timeService = inject(AstrolabioTimeService);
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  private clockSub?: Subscription;

  readonly timeZone = signal('Europe/Rome');
  readonly locale = signal('it-IT');

  readonly busy = signal<BusyState>('idle');
  readonly status = signal<TimeStatusResponse['data'] | null>(null);
  readonly clock = signal<LiveClockValue | null>(null);

  readonly manualForm = this.fb.nonNullable.group({
    utcIso: [
      '',
      [
        Validators.required,
        Validators.pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/),
      ],
    ],
  });

  readonly ntpEnabled = computed(() => this.status()?.ntpEnabled ?? null);
  readonly ntpSynced = computed(() => this.status()?.ntpSynced ?? null);
  readonly rtcDevice = computed(() => this.status()?.rtcDevice ?? null);
  readonly rtcRaw = computed(() => this.status()?.rtcRaw ?? null);
  readonly systemUtcIso = computed(() => this.status()?.systemUtcIso ?? null);
  readonly provider = computed(() => this.status()?.provider ?? null);

  readonly isBusy = computed(() => this.busy() !== 'idle');

  readonly browserDeltaMs = computed(() => this.clock()?.browserDeltaMs ?? null);
  readonly browserDeltaSeconds = computed(() => {
    const value = this.browserDeltaMs();
    return value == null ? null : Math.round(value / 1000);
  });

  ngOnInit(): void {
    this.refresh();
  }

  ngOnDestroy(): void {
    this.clockSub?.unsubscribe();
  }

  refresh(): void {
    this.loadStatus();
    this.startClock();
  }

  private startClock(): void {
    this.clockSub?.unsubscribe();

    this.clockSub = this.timeService
      .createLiveClock(this.timeZone(), this.locale())
      .subscribe({
        next: (clock) => this.clock.set(clock),
        error: (err) => {
          console.error(err);
          this.toast('Errore nel caricamento dell’orologio');
        },
      });
  }

  private loadStatus(): void {
    this.busy.set('loading');

    this.timeService.getStatus().subscribe({
      next: (response) => {
        this.status.set(response.data);
        this.busy.set('idle');
      },
      error: (err) => {
        console.error(err);
        this.busy.set('idle');
        this.toast('Errore nel caricamento stato');
      },
    });
  }

  useAutomaticTime(): void {
    this.busy.set('auto');

    this.timeService.setAutomaticTime().subscribe({
      next: () => {
        this.toast('Orario automatico attivato');
        this.refresh();
      },
      error: (err) => {
        console.error(err);
        this.busy.set('idle');
        this.toast(this.extractApiError(err, 'Impossibile attivare l’orario automatico'));
      },
    });
  }

  saveRtc(): void {
    this.busy.set('saveRtc');

    this.timeService.saveSystemToRtc().subscribe({
      next: () => {
        this.toast('RTC aggiornato');
        this.refresh();
      },
      error: (err) => {
        console.error(err);
        this.busy.set('idle');
        this.toast(this.extractApiError(err, 'Impossibile salvare su RTC'));
      },
    });
  }

  setManualUtc(): void {
    if (this.manualForm.invalid) {
      this.manualForm.markAllAsTouched();
      return;
    }

    const utcIso = this.manualForm.getRawValue().utcIso.trim();
    this.busy.set('manual');

    this.timeService.setManualUtc(utcIso).subscribe({
      next: () => {
        this.toast('Orario UTC impostato');
        this.refresh();
      },
      error: (err) => {
        console.error(err);
        this.busy.set('idle');
        this.toast(this.extractApiError(err, 'Impossibile impostare l’orario'));
      },
    });
  }

  fillNowUtc(): void {
    const nowIso = new Date().toISOString().slice(0, 19) + 'Z';
    this.manualForm.patchValue({ utcIso: nowIso });
  }

  fillAstrolabioUtc(): void {
    const utcIso = this.clock()?.utcIso;
    if (!utcIso) return;
    this.manualForm.patchValue({ utcIso: utcIso.slice(0, 19) + 'Z' });
  }

  statusLabel(value: boolean | null): string {
    if (value === true) return 'Attivo';
    if (value === false) return 'Disattivo';
    return '—';
  }

  statusClass(value: boolean | null): string {
    if (value === true) return 'bg-emerald-500';
    if (value === false) return 'bg-amber-500';
    return 'bg-neutral-300';
  }

  syncStateLabel(): string {
    const state = this.clock()?.syncState;
    if (state === 'synced') return 'Allineato al browser';
    if (state === 'drift') return 'Leggermente sfasato';
    if (state === 'error') return 'Orario sballato';
    return '—';
  }

  syncStateClass(): string {
    const state = this.clock()?.syncState;
    if (state === 'synced') return 'bg-emerald-500';
    if (state === 'drift') return 'bg-amber-500';
    if (state === 'error') return 'bg-red-500';
    return 'bg-neutral-300';
  }

  private extractApiError(err: any, fallback: string): string {
    return (
      err?.error?.message ||
      err?.message ||
      fallback
    );
  }

  private toast(message: string): void {
    this.snackBar.open(message, 'OK', {
      duration: 3200,
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }
}