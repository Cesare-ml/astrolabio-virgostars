import { Component, OnInit, Input, Output, EventEmitter, ViewEncapsulation, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';
import { concat, Observable, of, Subject } from 'rxjs';
import { catchError, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { NgSelectModule } from '@ng-select/ng-select';
import moment from 'moment-timezone';


import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { map } from 'rxjs/operators';

import { PosizioniService } from '../../services/posizioni.service';
import { CittaLocalDB,PosizioneLocalDB } from 'grafici-astrologici';

@Component({
    selector: 'selettore-luogo',
    templateUrl: './selettore-luogo.component.html',
    styleUrls: ['./selettore-luogo.component.sass'],
    imports: [
        ReactiveFormsModule,
        FormsModule,
        NgSelectModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        HttpClientModule,
        MatFormFieldModule,
        MatInputModule,
        MatCheckboxModule,
        MatButtonModule,
        MatDatepickerModule,
        MatNativeDateModule,
        MatIconModule,
        MatSelectModule,
        MatTooltipModule
    ],
    encapsulation: ViewEncapsulation.None
})
export class SelettoreLuogoComponent implements OnInit {
  private _posizione: PosizioneLocalDB;

  statoDefault:string = 'Italy';
  statoSelezionato:string|undefined = undefined;

  @Input() mostraCoordinateCitta: boolean = false;
  @Input() mostraUsaCittaManuale: boolean = true;

  @Input() set posizione(t: PosizioneLocalDB) {
    this._posizione = t;
    this.initPosizione(this._posizione);
    if (this._posizione?.citta?.stato) {
      const cittaDefault = [];
      if (this._posizione?.citta?._ObjId) {
        cittaDefault.push(this._posizione.citta);
        this.statoSelezionato = this._posizione.citta.stato;
        
        this.forzaAggiornamentoStatoSelezionato();
      }
      //console.log(this._posizione,cittaDefault,this.statoSelezionato);
      this.loadCitta(cittaDefault);
    }
  }

  get posizione(): PosizioneLocalDB {
    return this._posizione;
  }

  @Output() posizioneChange: EventEmitter<PosizioneLocalDB> = new EventEmitter<PosizioneLocalDB>();

  aggiornaLuogoSpoiler = false;
  stati: string[] = [];
  citta$: Observable<CittaLocalDB[]> = new Observable<CittaLocalDB[]>();
  listaCitta: CittaLocalDB[] = [];
  cittaLoading: boolean = false;
  cittaInput$ = new Subject<string>();

  checkboxId = Math.random().toString(36).substring(2);
  tzLista = moment.tz.names().filter(tz => tz.startsWith('Etc/') || tz.startsWith('UTC'));

  posManualeInput = {
    longitudine: { gradi: 0, minuti: 0, secondi: 0, dir: 'N' },
    latitudine: { gradi: 0, minuti: 0, secondi: 0, dir: 'O' },
  };

  constructor(private PosizioniService: PosizioniService) {

    this.PosizioniService.getStati().subscribe((stati) => {
      //console.log(stati);
      
      this.stati = stati.sort();

      if(!this.statoSelezionato) {
        for(var i=0; i<this.stati.length; i++) {
          if(this.stati[i] == this.statoDefault 
            || this.stati[i] == this.statoDefault
          ) {
            this.statoSelezionato = this.stati[i];
            this.onStatoChange()
            break;
          }
        }
      }
      this.forzaAggiornamentoStatoSelezionato();
    });
  }

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {}

  onChange(): void {}

  // Selezione Luogo
  onStatoChange(): void {
    this.posizione.citta = new CittaLocalDB();
    this.posizione.citta_id = undefined;
    this.loadCitta([]);
  }

  forzaAggiornamentoStatoSelezionato(){
    if(this.statoSelezionato && this.stati){
      for(var i=0; i<this.stati.length; i++){
        if(this.stati[i] == this.statoSelezionato){
          this.statoSelezionato = this.stati[i];
        }
      }
    }
  }

  private loadCitta(cittaDefault: CittaLocalDB[]): void {
    this.citta$ = concat(
      of(cittaDefault),
      this.cittaInput$.pipe(
        distinctUntilChanged(),
        tap(() => (this.cittaLoading = true)),
        switchMap((term) => {
          return this.PosizioniService.getCittaDaStato(this.statoSelezionato ?? '', term).pipe(
            catchError(() => of([])),
            tap(() => {this.cittaLoading = false;})
          )
        }
        )
      )
    );
  }

  cercaCitta(s: string, item: any): boolean {
    return true;
  }

  trackByFn(t: CittaLocalDB): number | undefined {
    return t?._ObjId;
  }

  toggleposizione_manuale(): void {
    if (this.posizione.usa_posizione_manuale) {
      // Se il checkbox è attivo
      this.posizione.posizione_manuale = { lat: 0, lng: 0, tz: 'UTC' };
      this.setPosManualeInputVals(this.posizione.posizione_manuale.lng, 'longitudine');
      this.setPosManualeInputVals(this.posizione.posizione_manuale.lat, 'latitudine');
      this.posizione_manualeChange();
    } else {
      // Se il checkbox è disattivo
      if (this.posizione.citta?._ObjId) {
        this.posizioneChange.emit(this.posizione);
      } else {
        this.posizione.citta = new CittaLocalDB();
      }
    }
  }


  cittaSelezionataChange(e: CittaLocalDB): void {
    if (e && e !== this.posizione.citta) {
      this.posizione.citta = e;
      this.posizione.citta_id = e._ObjId;
      this.posizioneChange.emit(this.posizione);
    }
  }

  setPosManualeInputVals(val: number, asse: 'longitudine' | 'latitudine'): void {
    const valAbs = Math.abs(val);
    const gradi = Math.trunc(valAbs);
    const minuti = Math.trunc((valAbs - gradi) * 60);
    const secondi = Math.trunc(((valAbs - gradi) * 60 - minuti) * 60);

    const dir = asse === 'latitudine'
      ? val >= 0 ? 'N' : 'S'
      : val >= 0 ? 'E' : 'O';

    this.posManualeInput[asse] = { gradi, minuti, secondi, dir };
  }

  getPosManualeInputVals(asse: 'longitudine' | 'latitudine'): number {
    const dec =
      this.posManualeInput[asse].gradi +
      this.posManualeInput[asse].minuti / 60 +
      this.posManualeInput[asse].secondi / 3600;

    return this.posManualeInput[asse].dir === 'S' || this.posManualeInput[asse].dir === 'O'
      ? -dec
      : dec;
  }

  onPosManualeInputValsChange(): void {
    this.posizione.posizione_manuale.lng = this.getPosManualeInputVals('longitudine');
    this.posizione.posizione_manuale.lat = this.getPosManualeInputVals('latitudine');
    this.posizione_manualeChange();
  }

  posizione_manualeChange(): void {
    if (
      this.posizione.posizione_manuale &&
      this.posizione.posizione_manuale.lng != null &&
      this.posizione.posizione_manuale.lat != null &&
      this.posizione.posizione_manuale.tz
    ) {
      this.posizioneChange.emit(this.posizione);
    }
  }

  initPosizione(t: PosizioneLocalDB): void {
    if(t){
      t.posizione_manuale ||= {};
      if (t.posizione_manuale.lng) this.setPosManualeInputVals(t.posizione_manuale.lng, 'longitudine');
      if (t.posizione_manuale.lat) this.setPosManualeInputVals(t.posizione_manuale.lat, 'latitudine');
    }

    //t.CittaLocalDB ||= { stato: this.statoDefault };
  }

  get debug(): string {
    return JSON.stringify(this.posizione);
  }
}
