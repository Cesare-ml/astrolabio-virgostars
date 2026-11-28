import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Subject, timer } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { WifiService } from '../../services/wifi.service';

type WifiUiPhase =
  | 'idle'
  | 'loading'
  | 'scanning'
  | 'waiting-device-back-after-scan'
  | 'connecting'
  | 'waiting-device-back-after-connect'
  | 'saving-hotspot-password'
  | 'factory-resetting'
  | 'offline-temporary'
  | 'error';

type PostActionScreen =
  | null
  | 'after-reset'
  | 'after-disconnect'
  | 'during-connect'
  | 'connect-failed-hint';

function samePasswordValidator(group: AbstractControl) {
  const password = group.get('password')?.value ?? '';
  const confirmPassword = group.get('confirmPassword')?.value ?? '';
  return password && confirmPassword && password !== confirmPassword
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-wifi',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './wifi.component.html'
})
export class WifiComponent implements OnInit, OnDestroy {
  private wifiService = inject(WifiService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  private destroy$ = new Subject<void>();

  status: any = null;
  credentials: any = null;
  networks: any[] = [];
  selectedNetwork: any = null;

  loading = false;
  scanning = false;
  connecting = false;
  savingHotspotPassword = false;
  factoryResetting = false;

  uiPhase: WifiUiPhase = 'idle';
  uiMessage = '';

  showHotspotPassword = false;
  showHotspotPasswordConfirm = false;

  postActionScreen: PostActionScreen = null;
  pendingTargetSsid = '';

  connectForm = this.fb.group({
    ssid: ['', Validators.required],
    password: ['']
  });

  hotspotForm = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required, Validators.minLength(8)]]
    },
    { validators: samePasswordValidator }
  );

  ngOnInit() {
    this.loadData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get normalizedMode(): 'ap' | 'sta' | 'connecting' | 'unknown' {
    const mode = String(this.status?.mode || '').toLowerCase();

    if (mode === 'ap') return 'ap';
    if (mode === 'sta' || mode === 'client' || mode === 'managed') return 'sta';
    if (mode === 'connecting') return 'connecting';
    return 'unknown';
  }

  get isAp(): boolean {
    return this.normalizedMode === 'ap';
  }

  get isSta(): boolean {
    return this.normalizedMode === 'sta';
  }

  get isBusy(): boolean {
    return (
      this.loading ||
      this.scanning ||
      this.connecting ||
      this.savingHotspotPassword ||
      this.factoryResetting
    );
  }

  get hotspotSsid(): string {
    return this.credentials?.ssid || 'Astrolabio';
  }

  get currentModeLabel(): string {
    if (this.normalizedMode === 'ap') return 'Hotspot attivo';
    if (this.normalizedMode === 'sta') return 'Connesso a una rete Wi-Fi';
    if (this.normalizedMode === 'connecting') return 'Connessione in corso';
    return 'Stato rete non disponibile';
  }

  get currentNetworkLabel(): string {
    if (this.normalizedMode === 'sta') {
      return (
        this.status?.currentSsid ||
        this.status?.ssid ||
        this.status?.targetSsid ||
        'Rete Wi-Fi non disponibile'
      );
    }

    if (this.normalizedMode === 'ap') {
      return this.hotspotSsid;
    }

    return '—';
  }

  get selectedSsid(): string {
    return (
      this.selectedNetwork?.ssid ||
      this.connectForm.get('ssid')?.value ||
      ''
    );
  }

  get hotspotPasswordsMatch(): boolean {
    return !this.hotspotForm.hasError('passwordMismatch');
  }

  get showConnectArea(): boolean {
    return this.isAp || this.normalizedMode === 'unknown';
  }

  loadData(showLoading = true) {
    this.loadStatus(showLoading);
    this.loadCredentials();
  }

  loadStatus(showLoading = true) {
    if (showLoading) {
      this.loading = true;
      this.uiPhase = 'loading';
      this.uiMessage = 'Controllo stato rete...';
    }

    this.wifiService.getStatus().pipe(
      finalize(() => {
        this.loading = false;
      })
    ).subscribe({
      next: (res) => {
        this.status = res.data;
        this.uiPhase = 'idle';
        this.uiMessage = '';

        if (this.isSta) {
          this.postActionScreen = null;
        }
      },
      error: () => {
        if (!this.scanning && !this.connecting && !this.factoryResetting) {
          this.uiPhase = 'offline-temporary';
          this.uiMessage = 'Dispositivo temporaneamente non raggiungibile.';
        }
      }
    });
  }

  loadCredentials() {
    this.wifiService.getCredentials().subscribe({
      next: (res) => {
        this.credentials = res.data;

        const password = this.credentials?.password || '';
        this.hotspotForm.patchValue({
          password,
          confirmPassword: password
        }, { emitEvent: false });
      },
      error: () => {
        // Nessun blocco UX per questo errore.
      }
    });
  }

  startScan() {
    if (this.isBusy || !this.showConnectArea) return;

    this.scanning = true;
    this.networks = [];
    this.selectedNetwork = null;
    this.postActionScreen = null;
    this.uiPhase = 'scanning';
    this.uiMessage =
      'Ricerca reti in corso. Per alcuni secondi il dispositivo potrebbe risultare non raggiungibile.';

    this.wifiService.startScan().subscribe({
      next: () => {
        this.uiPhase = 'waiting-device-back-after-scan';
        this.uiMessage =
          'Ricerca avviata. Attendo che il dispositivo torni online...';
        this.pollScanSafely();
      },
      error: () => {
        this.uiPhase = 'waiting-device-back-after-scan';
        this.uiMessage =
          'Il dispositivo si è temporaneamente scollegato per cercare le reti. Attendo il ritorno online...';
        this.pollScanSafely();
      }
    });
  }

  pollScanSafely(attempt = 0) {
    if (attempt > 20) {
      this.scanning = false;
      this.uiPhase = 'error';
      this.uiMessage =
        'Non sono riuscito a recuperare l’elenco reti. Riprova tra qualche secondo.';
      return;
    }

    timer(2000).pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.wifiService.getScanResult().subscribe({
        next: (res) => {
          const data = res.data;

          if (data?.status === 'done') {
            this.networks = data.networks || [];
            this.scanning = false;
            this.uiPhase = 'idle';
            this.uiMessage = this.networks.length
              ? ''
              : 'Nessuna rete trovata. Avvicina il dispositivo al router e riprova.';
          } else {
            this.pollScanSafely(attempt + 1);
          }
        },
        error: () => {
          this.uiPhase = 'waiting-device-back-after-scan';
          this.uiMessage =
            'Il dispositivo sta ancora tornando online dopo la ricerca reti...';
          this.pollScanSafely(attempt + 1);
        }
      });
    });
  }

  selectNetwork(network: any) {
    this.selectedNetwork = network;

    this.connectForm.patchValue({
      ssid: network?.ssid || '',
      password: ''
    });

    setTimeout(() => {
      document.getElementById('connect-panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }, 50);
  }

  connect() {
    if (this.connectForm.invalid || this.isBusy || !this.showConnectArea) return;

    const { ssid, password } = this.connectForm.value;

    this.connecting = true;
    this.pendingTargetSsid = ssid || '';
    this.postActionScreen = 'during-connect';
    this.uiPhase = 'connecting';
    this.uiMessage = `Sto provando a collegare Astrolabio alla rete "${ssid}".`;

    this.wifiService.connect(ssid!, password || '').subscribe({
      next: () => {
        this.uiPhase = 'waiting-device-back-after-connect';
        this.uiMessage =
          'Tentativo di connessione inviato. Attendo che il dispositivo si colleghi alla rete...';
        this.waitUntilDeviceBackAfterConnect();
      },
      error: () => {
        this.uiPhase = 'waiting-device-back-after-connect';
        this.uiMessage =
          'Il dispositivo si è temporaneamente scollegato durante il tentativo di connessione. Attendo il ritorno online...';
        this.waitUntilDeviceBackAfterConnect();
      }
    });
  }

  waitUntilDeviceBackAfterConnect(attempt = 0) {
    if (attempt > 20) {
      this.connecting = false;
      this.uiPhase = 'error';
      this.uiMessage = '';
      this.postActionScreen = 'connect-failed-hint';
      return;
    }

    timer(3000).pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.wifiService.getStatus().subscribe({
        next: (res) => {
          this.status = res.data;
          this.connecting = false;
          this.uiPhase = 'idle';
          this.uiMessage = '';

          if (this.isSta) {
            this.postActionScreen = null;
            this.selectedNetwork = null;
            this.networks = [];
            this.snackBar.open('Astrolabio risulta collegato alla rete Wi-Fi.', 'Chiudi', {
              duration: 3500
            });
          } else if (this.isAp) {
            this.postActionScreen = 'connect-failed-hint';
          } else {
            this.postActionScreen = 'during-connect';
          }
        },
        error: () => {
          this.waitUntilDeviceBackAfterConnect(attempt + 1);
        }
      });
    });
  }

  forgetClient() {
    if (this.isBusy) return;

    const confirmed = window.confirm(
      'Vuoi disconnettere Astrolabio dalla rete Wi-Fi attuale e farlo tornare al suo hotspot?'
    );

    if (!confirmed) return;

    this.connecting = true;
    this.postActionScreen = null;
    this.uiPhase = 'connecting';
    this.uiMessage = 'Sto riportando Astrolabio al suo hotspot...';

    this.wifiService.forgetClient().subscribe({
      next: () => {
        this.connecting = false;
        this.uiPhase = 'idle';
        this.uiMessage = '';
        this.postActionScreen = 'after-disconnect';
      },
      error: () => {
        this.connecting = false;
        this.uiPhase = 'idle';
        this.uiMessage = '';
        this.postActionScreen = 'after-disconnect';
      }
    });
  }

  saveHotspotPassword() {
    if (this.hotspotForm.invalid || !this.hotspotPasswordsMatch || this.isBusy) {
      if (!this.hotspotPasswordsMatch) {
        this.uiPhase = 'error';
        this.uiMessage = 'Le due password dell’hotspot non coincidono.';
      }
      return;
    }

    const password = this.hotspotForm.get('password')?.value || '';

    this.savingHotspotPassword = true;
    this.uiPhase = 'saving-hotspot-password';
    this.uiMessage = 'Salvataggio password hotspot...';

    this.wifiService.setHotspotPassword(password).pipe(
      finalize(() => {
        this.savingHotspotPassword = false;
      })
    ).subscribe({
      next: () => {
        this.uiPhase = 'idle';
        this.uiMessage = '';
        this.snackBar.open('Password hotspot aggiornata.', 'Chiudi', {
          duration: 3500
        });
        this.loadCredentials();
      },
      error: () => {
        this.uiPhase = 'error';
        this.uiMessage = 'Non sono riuscito a salvare la password hotspot.';
      }
    });
  }

  factoryReset() {
    if (this.isBusy) return;

    const confirmed = window.confirm(
      'Vuoi davvero ripristinare le impostazioni Wi-Fi?\n\nAstrolabio dimenticherà la rete salvata e riattiverà il proprio hotspot.'
    );

    if (!confirmed) return;

    this.factoryResetting = true;
    this.postActionScreen = null;
    this.uiPhase = 'factory-resetting';
    this.uiMessage = 'Ripristino impostazioni Wi-Fi in corso...';

    this.wifiService.factoryReset().pipe(
      finalize(() => {
        this.factoryResetting = false;
      })
    ).subscribe({
      next: () => {
        this.uiPhase = 'idle';
        this.uiMessage = '';
        this.postActionScreen = 'after-reset';
      },
      error: () => {
        this.uiPhase = 'idle';
        this.uiMessage = '';
        this.postActionScreen = 'after-reset';
      }
    });
  }

  handleReloadAfterInstruction() {
    this.postActionScreen = null;
    this.loadData(false);
    window.location.reload();
  }

  trackBySsid(index: number, item: any): string {
    return item?.ssid || `${index}`;
  }
}