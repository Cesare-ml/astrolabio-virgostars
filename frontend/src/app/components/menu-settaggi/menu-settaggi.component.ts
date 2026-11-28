import { Component, OnInit, ViewChild,TemplateRef, ViewEncapsulation, computed, inject, signal  } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { AstrolabioTimeService, LiveClockValue } from '../../services/astrolabio-time.service';


// Angular Material
import { MatTabsModule, MatTabGroup  } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSliderModule } from '@angular/material/slider';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import {MatDialog, MatDialogRef, MatDialogModule} from '@angular/material/dialog';

import { Settaggi, TemaLocalDB } from 'grafici-astrologici';
import { ConfigsService, Configs } from '../../services/configs.service';
import { FormDatiTemaComponent } from '../form-dati-tema/form-dati-tema.component';

import { InfoTemaComponent } from '../pagina-dashboard/info-tema/info-tema.component';
import { SelettoreLuogoComponent } from '../selettore-luogo/selettore-luogo.component';

import { Subscription } from 'rxjs';

@Component({
  selector: 'app-menu-settaggi',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    // Material
    MatTabsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatOptionModule,
    MatSlideToggleModule,
    MatSliderModule,
    MatIconModule,
    MatButtonModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    FormDatiTemaComponent,
    InfoTemaComponent,
    SelettoreLuogoComponent
  ],
  templateUrl: './menu-settaggi.component.html',
  styleUrls: ['./menu-settaggi.component.sass'],
  encapsulation: ViewEncapsulation.None
})
export class MenuSettaggiComponent implements OnInit {
  @ViewChild(MatTabGroup) tabGroup!: MatTabGroup;

  configs: Configs;
  loading = true;
  saving = false;
  lastSaveOk: boolean | null = null;
  

  @ViewChild('temaRadixDialog') temaRadixDialog!: TemplateRef<any>
  @ViewChild('posizioneTransitiDialog') posizioneTransitiDialog!: TemplateRef<any>
  dialogRef?: MatDialogRef<any>

  modalitaGraficoList = [
    { id: 'orologio', label: 'Orologio' },
    { id: 'radix+transiti', label: 'Tema natale con transiti' },
    { id: 'transiti+sizigia', label: 'Orologio con luna nuova' },
    { id: 'orologio-portali', label: 'Orologio portali' },
    { id: 'ore-angeliche', label: 'Orologio Angelico' }
  ];

  skins = [
    { id: 'light-bn', label: 'Bianco' },
    { id: 'dark-bn', label: 'Nero' }
  ];

  interval_sec_options = [
    //{ id: 5, label: '5s' },
    { id: 1*60, label: '1 min' },
    { id: 2*60, label: '2 min' },
    { id: 4*60, label: '4 min' },
    { id: 10*60, label: '10 min' },
    { id: 30*60, label: '30 min' },
    { id: 60*60, label: '1 ora' },
  ];

  // Ordini personalizzati
  settaggiAspettiOrdine = [
    'congiunzione', 'opposizione', 'quadrato', 'trigono', 'sestile',
    'semiquadrato', 'quintile', 'quinconce', 'philunare', 'phisolare',
    'biquintile', 'novile', 'semiquintile', 'semisestile', 'settile',
    'parallelodideclinazione', 'antiparallelo'
  ];

  settaggiElementiCelestiOrdine = [
    "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
    "Chiron", "vertex", //"puntoFortuna",
    "AS", "DS", "MC", "IC",
    "mean Apogee", "mean Perigee", "osc. Apogee", "osc. Perigee",
    "mean Node", "mean Node Sud", "true Node", "true Node Sud",
    "Tyche", "Daimon", "Basis", "Ananke", "Eros", "Hermes", "Tolma", "Nike", "Nemesi"
  ];

  valoriOrb: number[] = Array.from({length: 12}, (_, i) => i + 1);

  // Variabili che useremo in *ngFor
  domificazioni = Object.entries(Settaggi.domificazioni);
  elementiCelesti = [];
  aspetti = [];

  liveClock: LiveClockValue | null = null;
  private liveClockSub?: Subscription;

  get transitTimeZone(): string {
    return this.configs?.settaggi?.modalita_adesso_posizione?.citta?.tz || 'UTC';
  }


  constructor(
    private configsService: ConfigsService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog, 
    private astrolabioTimeService: AstrolabioTimeService, 
  ) {}

  ngOnInit(): void {
    this.caricaConfigs();
    this.configsService.saving$.subscribe(v => this.saving = v);
    this.configsService.lastSaveOk$.subscribe(v => this.lastSaveOk = v);
  }
  ngOnDestroy(): void {
    this.liveClockSub?.unsubscribe();
  }

  private startTransitClock(): void {
    this.liveClockSub?.unsubscribe();

    this.liveClockSub = this.astrolabioTimeService
      .createLiveClock(this.transitTimeZone, 'it-IT')
      .subscribe({
        next: (clock) => {
          this.liveClock = clock;
        },
        error: (err) => {
          console.error('Errore orologio transiti', err);
        },
      });
  }
  getUtcOffset(timeZone: string): string {
    const now = new Date();

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);

    const tzPart = parts.find(p => p.type === 'timeZoneName')?.value;

    return tzPart?.replace('GMT', 'UTC') ?? 'UTC';
  }


  // metodo pubblico richiamabile dall'esterno
  apriTab(nome: string) {
    if (!this.tabGroup) return;

    switch (nome) {
      case 'domificazione':
        this.tabGroup.selectedIndex = 0; // primo tab
        break;
      case 'elementi':
        this.tabGroup.selectedIndex = 1;
        break;
      case 'aspetti':
        this.tabGroup.selectedIndex = 2;
        break;
    }
  }

  private caricaConfigs() {
    this.loading = true;
    this.configsService.getConfigs().subscribe({
      next: (data) => {
        this.configs = data;
        console.log(data);

        // 🔹 Ordina gli array seguendo i tuoi ordini predefiniti
        this.elementiCelesti = this.settaggiElementiCelestiOrdine
          .filter(k => !!Settaggi.elementiCelesti[k]) // solo quelli definiti nel modello
          .map(k => [k, Settaggi.elementiCelesti[k]]);

        this.aspetti = this.settaggiAspettiOrdine
          .filter(k => !!Settaggi.aspetti[k])
          .map(k => [k, Settaggi.aspetti[k]]);

        console.log(this.elementiCelesti);
        console.log(this.aspetti);

        this.loading = false;
        this.startTransitClock();
      },
      error: (err) => {
        console.error('Errore caricamento settaggi:', err);
        this.snackBar.open('Errore durante il caricamento ⚠️', 'Chiudi', { duration: 4000 });
        this.loading = false;
      }
    });
  }
  // #########
  // # RADIX #
  // #########
  apriModalTemaRadix() {
    this.dialogRef = this.dialog.open(this.temaRadixDialog, {
      width: '400px',
      disableClose: true
    })
  }
  apriModalPosizioneTransiti() {
    this.dialogRef = this.dialog.open(this.posizioneTransitiDialog, {
      width: '400px',
      disableClose: true
    })
  }
  onTemaRadixDialogSalva(t:TemaLocalDB) {
    this.configs.temaUtente = t;
    this.configsService.salvaConfigsDebounced(this.configs);
    this.chiudiDialog();
  }
  onPosizioneDialogSalva(t:TemaLocalDB) {
    this.configs.settaggi.modalita_adesso_posizione = t.posizione;
    this.configsService.salvaConfigsDebounced(this.configs);
    this.startTransitClock();
    this.chiudiDialog();
  }

  
  
  // ####################
  // # Funzioni utility #
  // ####################

  chiudiDialog() {
    this.dialogRef?.close()
  }
  astroiNomeToCodice(nome:string){
    if(!nome) return "";
    return nome.toLowerCase().replace(/\./g, '').replace(/\s+/g, '-');
  }

  onSettaggiChange() {
    this.configsService.salvaConfigsDebounced(this.configs);
  }

/*
  reset() {
    this.configs = {};
  }*/

  applica() {
    this.configsService.salvaConfigs(this.configs).subscribe({
      next: () => {
        this.snackBar.open('Settaggi salvati con successo ✅', 'Chiudi', { duration: 3000 });
      },
      error: (err) => {
        console.error('Errore salvataggio settaggi:', err);
        this.snackBar.open('Errore durante il salvataggio ❌', 'Chiudi', { duration: 4000 });
      }
    });
  }
}
