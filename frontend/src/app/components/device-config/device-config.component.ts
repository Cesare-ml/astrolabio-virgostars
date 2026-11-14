import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs/operators';

import { ConfigsService, DeviceInfo, EinkConfig, EinkDisplayType } from '../../services/configs.service';

@Component({
  selector: 'app-device-config',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule
  ],
  templateUrl: './device-config.component.html'
})
export class DeviceConfigComponent implements OnInit {
  private fb = inject(FormBuilder);
  private configsService = inject(ConfigsService);

  loading = signal(true);
  initializing = signal(false);
  saving = signal(false);

  deviceInfo = signal<DeviceInfo | null>(null);
  einkConfigPresent = signal<boolean>(false);
  einkMissing = signal<boolean>(false);
  saveOk = signal<boolean | null>(null);
  errorMessage = signal<string | null>(null);

  einkForm: FormGroup = this.fb.group({
    display: [null as EinkDisplayType],
    b_n: [true],
    VCOM_display: [null as number | null],
    imgPaddingLeftPx: [118],
    imgPaddingTopPx: [0],
    imgScale: [1],
    imgRotateDeg: [-90]
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.configsService.getDeviceInfo().subscribe({
      next: (info) => {
        this.deviceInfo.set(info);
        this.einkConfigPresent.set(!!info.einkConfigPresent);
      },
      error: () => {
        this.errorMessage.set('Errore nel caricamento delle informazioni del dispositivo');
      }
    });

    this.configsService.getEinkConfig(true)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (config) => {
          if (!config) {
            this.einkMissing.set(true);
            return;
          }

          this.einkMissing.set(false);
          this.patchForm(config);
        },
        error: () => {
          this.errorMessage.set('Errore nel caricamento della configurazione e-ink');
        }
      });
  }

  initEinkConfig(): void {
    this.initializing.set(true);
    this.errorMessage.set(null);

    this.configsService.initEinkConfig()
      .pipe(finalize(() => this.initializing.set(false)))
      .subscribe({
        next: (config) => {
          this.einkMissing.set(false);
          this.einkConfigPresent.set(true);
          this.patchForm(config);
        },
        error: () => {
          this.errorMessage.set('Impossibile inizializzare la configurazione e-ink');
        }
      });
  }

  save(): void {
    const value = this.einkForm.getRawValue();

    const payload: EinkConfig = {
      display: value.display,
      'b/n': !!value.b_n,
      VCOM_display: value.VCOM_display === null || value.VCOM_display === '' ? null : Number(value.VCOM_display),
      imgPaddingLeftPx: Number(value.imgPaddingLeftPx),
      imgPaddingTopPx: Number(value.imgPaddingTopPx),
      imgScale: Number(value.imgScale),
      imgRotateDeg: Number(value.imgRotateDeg)
    };

    this.saving.set(true);
    this.saveOk.set(null);
    this.errorMessage.set(null);

    this.configsService.saveEinkConfig(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.saveOk.set(true);
        },
        error: (err) => {
          this.saveOk.set(false);
          this.errorMessage.set(err?.error?.error || 'Errore durante il salvataggio');
        }
      });
  }

  private patchForm(config: EinkConfig): void {
    this.einkForm.patchValue({
      display: config.display,
      b_n: config['b/n'],
      VCOM_display: config.VCOM_display,
      imgPaddingLeftPx: config.imgPaddingLeftPx,
      imgPaddingTopPx: config.imgPaddingTopPx,
      imgScale: config.imgScale,
      imgRotateDeg: config.imgRotateDeg
    });
  }
}