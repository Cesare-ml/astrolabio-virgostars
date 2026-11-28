import {Component, ViewEncapsulation, OnInit, TemplateRef, Input, Output, EventEmitter, ElementRef, ViewChild, AfterViewInit, Inject, OnDestroy, HostListener, DOCUMENT} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { NgSelectModule } from '@ng-select/ng-select';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatDialog, MatDialogRef, MatDialogModule} from '@angular/material/dialog';

import { FormDatiTemaComponent } from '../../form-dati-tema/form-dati-tema.component';

import {SettaggiService} from '../../../services/configs.service';
import {TemiService} from '../../../services/temi.service';
import {TemaGraficoService} from '../../../services/tema-grafico.service';
import {AstroCalcsService} from '../../../services/astro/astro-calcs.service';

import {Tema,TemaRender, Posizione, defaultOpzioniGrafico, OpzioniGrafico} from 'grafici-astrologici';
import { CardTemaComponent } from '../../card-tema/card-tema.component';
import { SkinManager } from 'grafici-astrologici';

import {AstroiElPipe} from '../../../pipes/astroi-el.pipe';

import moment from 'moment-timezone';
import { firstValueFrom, Observable, take, finalize, map, tap } from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { InfoTemaComponent } from '../info-tema/info-tema.component';
import { SelettoreLuogoComponent } from '../../selettore-luogo/selettore-luogo.component';

import { debounce } from 'lodash';
import { SelettoreLuogoMappaComponent } from './selettore-luogo-mappa/selettore-luogo-mappa.component';
import { IfAboveDirective } from 'frontend/src/app/directives/if-above.directive';

const SINODI_ELEMENTI_CELESTI_SELEZIONABILI = ['Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto',/*'osc. Apogee','osc. Perigee',*/'true Node','true Node Sud'] as const;

type SinodoElementoCeleste = typeof SINODI_ELEMENTI_CELESTI_SELEZIONABILI[number];
interface OpzioniSinodo {
  riferimentoSinodico: 'radix' | 'transiti';
  visualizza: 'solo-sinodo' | 'transito+sinodo';
  elementiCelestiSelezionabili:  typeof SINODI_ELEMENTI_CELESTI_SELEZIONABILI;
  elementoCelesteSelezionato: SinodoElementoCeleste | null
  renders: Record<SinodoElementoCeleste, TemaRender>
}

@Component({
    selector: 'app-funzioni-tema-render',
    templateUrl: './funzioni-tema-render.component.html',
    styleUrls: ['./funzioni-tema-render.component.sass'],
    imports: [
        ReactiveFormsModule,
        FormsModule,
        NgSelectModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        HttpClientModule,
        MatFormFieldModule,
        MatSelectModule,
        MatToolbarModule,
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
        MatDialogModule,
        MatProgressSpinner,

        FormDatiTemaComponent,

        MatButtonToggleModule,
        CardTemaComponent,

        AstroiElPipe,
        IfAboveDirective,

        InfoTemaComponent,  
        SelettoreLuogoComponent,
        SelettoreLuogoMappaComponent
    ],
    standalone: true,
    encapsulation: ViewEncapsulation.None
})
export class FunzioniTemaRenderComponent implements OnInit {

  @ViewChild('content') elementView: ElementRef;

  @ViewChild('transitiDialog') transitiDialog!: TemplateRef<any>
  @ViewChild('sinastriaDialog') sinastriaDialog!: TemplateRef<any>
  dialogRef?: MatDialogRef<any>

  _lavagna:{temaRenderRadix:TemaRender,temaRenderTransiti:TemaRender,temaRenderSinastria:TemaRender} = {
    temaRenderRadix: null,
    temaRenderTransiti: null,
    temaRenderSinastria: null,
  };
  _temaRenderRadix: TemaRender = null;
  _temaRenderTransiti: TemaRender = null;
  _temaRenderSinastria: TemaRender = null;
  _temaRadix: Tema = null;

  @Input() set lavagna(l) {
    this._lavagna = l;
  }
  @Input() set temaRenderRadix(render: TemaRender) {
    this._temaRenderRadix = render;
  }
  @Input() set temaRenderTransiti(render: TemaRender) {
    this._temaRenderTransiti = render;
  }
  @Input() set temaRenderSinastria(render: TemaRender) {
    this._temaRenderSinastria = render;
  }
  @Input() set temaRadix(tema:Tema) {
    this._temaRadix = tema;
  }
  get lavagna() { return this._lavagna; }
  get temaRenderRadix() { return this._temaRenderRadix; }
  get temaRenderTransiti() { return this._temaRenderTransiti; }
  get temaRenderSinastria() { return this._temaRenderSinastria; }
  get temaRadix() {return this._temaRadix; }

  @Input() opzioni:OpzioniGrafico;

  loading = false;

  temaTransiti: Tema;
  temaSinodo: Tema;
  temaSinastria: Tema;
  temaRivSolare: Tema;

  annoRivSolare: number;
  annoRivSolareMap = {};
  posizioneRivSolare:Posizione;
  temaRenderRivSolare:TemaRender;
  mostraSelettoreLuogoMappa:boolean = false;


  tabStrumentoAttivo: 'transiti' | 't.sinodici' | 'sinastria' | 'riv.solare' | null = null;
  opzioniSinodo: OpzioniSinodo = {
    riferimentoSinodico: 'radix',
    visualizza: 'solo-sinodo',
    elementiCelestiSelezionabili: SINODI_ELEMENTI_CELESTI_SELEZIONABILI,
    elementoCelesteSelezionato: 'Moon',
    renders: null
  }

  public constructor(
    private AstroCalcsService: AstroCalcsService,
    private dialog: MatDialog, 
    @Inject(DOCUMENT) private document: any
  ) {}

  public ngOnInit(): void {}
  public ngOnDestroy(): void {}
  
  renderTema(tema:Tema): Observable<TemaRender>{
    var dataoraLocale = tema.data + ' ' + (tema.orario_sconosciuto ? '12:00:00' : tema.ora);
    // Converto al fuso orario della posizione
    var dataoraUtc = moment.tz(dataoraLocale, tema.posizione.getTz())
        .utc()
        .format('YYYY-MM-DD HH:mm:ss')
    ;

    return this.AstroCalcsService.renderTemaByDataoraUTC(
        dataoraUtc,
        tema.posizione.getLat(),
        tema.posizione.getLng(),
        !tema.orario_sconosciuto, //calcola case
        true, //calcola sinodi
    );
  }

  // #################
  // # Tab Strumento #
  // #################
  tabStrumentoClick(nomeTab) {
    const tabPrec = this.tabStrumentoAttivo;

    if(tabPrec == nomeTab) {
      this.tabStrumentoAttivo = null;
      this.opzioni.mostraTransiti = false;
      this.opzioni.mostraSinastria = false;
      
      switch(tabPrec) {
        case 'riv.solare':
          this.chiudiRivSolare();
          break;
      }
    } else {
      this.tabStrumentoAttivo = nomeTab;

      switch(tabPrec) {
        case 'riv.solare':
          this.chiudiRivSolare();
          break;
      }

      switch(nomeTab) {
        case 'transiti':
          if(!this.temaTransiti){
            this.initTransiti();
          } else {
            this.lavagna.temaRenderTransiti = this.temaRenderTransiti;
          }
          this.opzioni.mostraTransiti = true;
          this.opzioni.mostraTransitiSinodici = false;
          this.opzioni.mostraSinastria = false;
          break;
        case 't.sinodici':
          this.opzioni.mostraSinastria = false;
          this.lavagna.temaRenderSinastria = null;
          if(this.opzioni.mostraTransiti) {
            this.transitoSinodicoSetRiferimento('transiti');
          } else {
            this.aggiornaTransitiSinodici();
          }
          break;
        case 'sinastria':
          if(tabPrec == 't.sinodici'){
            this.lavagna.temaRenderSinastria = null;
          }
          this.opzioni.mostraTransiti = false;
          this.lavagna.temaRenderTransiti = undefined;
          if(this.lavagna.temaRenderSinastria) {
            this.lavagna.temaRenderSinastria = this.temaRenderSinastria;
            this.opzioni.mostraSinastria = true;
          } else {
            this.apriModalSinastria();
          }
          break;
        
        case 'riv.solare':
          this.opzioni.mostraTransiti = false;
          this.opzioni.mostraSinastria = false;
          this.opzioni.mostraTransitiSinodici = false;
          this.lavagna.temaRenderTransiti = undefined;
          this.lavagna.temaRenderSinastria = undefined;
          this.initRivSolare();
          break;
      }
    }
  }

  // ############
  // # TRANSITI #
  // ############
  public initTransiti(): Observable<TemaRender>  {

    const adesso_m = moment.utc();

    const tema_adesso = new Tema({
      nome: "Adesso",
      data: adesso_m.tz(this.temaRadix.posizione.getTz()).format('YYYY-MM-DD'),
      ora: adesso_m.tz(this.temaRadix.posizione.getTz()).format('HH:mm:ss'),
      posizione: new Posizione(this.temaRadix.posizione)
    })
    
    console.log(this.temaRadix.posizione,tema_adesso.posizione);

    this.temaTransiti = tema_adesso;

    this.loading=true;
    return this.renderTema(this.temaTransiti).pipe(
      take(1),
      tap((render: TemaRender) => {
        this.temaRenderTransiti = render;
        this.lavagna.temaRenderTransiti = render;
      }),
      finalize(() => {
        this.loading = false;
      })
    );
  }

  apriModalTransiti() {
    this.dialogRef = this.dialog.open(this.transitiDialog, {
      width: '400px',
      disableClose: true
    })
  }

  onTransitiDialogCalcola($event: {render:TemaRender|null, tema:Tema}) {
    this.temaTransiti = $event.tema;
    if($event.render) {
      this.temaRenderTransiti = $event.render;
      this.opzioni.mostraTransiti = true;
      if(this.tabStrumentoAttivo=='t.sinodici'){
        this.aggiornaTransitiSinodici();
      }
      this.chiudiDialog();
    } else {
      this.renderTema(this.temaTransiti)
        .pipe(take(1))
        .subscribe((render:TemaRender)=>{
          this.temaRenderTransiti = render;
          this.lavagna.temaRenderTransiti = render;
          this.opzioni.mostraTransiti = true;
          if(this.tabStrumentoAttivo=='t.sinodici'){
            this.aggiornaTransitiSinodici();
          }
          this.chiudiDialog();
      });
    }
  }

  chiudiDialog() {
    this.dialogRef?.close()
  }

  // #####################
  // # TRANSITI SINODICI #
  // #####################

  transitoSinodicoSetRiferimento(ref: 'radix' | 'transiti') {
    this.opzioniSinodo.riferimentoSinodico = ref;
    if(ref=='transiti' && !this.temaTransiti){
      this.initTransiti().subscribe({
        next: () => {
          this.aggiornaTransitiSinodici();
        },
        error: (err) => {
          // gestisci errori
        }
      });
    } else {
      
      this.aggiornaTransitiSinodici();
    }
  }

  transitoSinodicoSetVisualizza(v: 'solo-sinodo' | 'transito+sinodo') {
    this.opzioniSinodo.visualizza = v;
    this.aggiornaTransitiSinodici();
  }

  async transitiSinodiciSelezionaElCeleste(el: SinodoElementoCeleste) {
    this.opzioniSinodo.elementoCelesteSelezionato = el
    this.aggiornaTransitiSinodici();
  }

  aggiornaTransitiSinodici() {
    let renderSinodo;

    let posizioneSinodo;
    let dataoraSinodo;

    this.opzioni.mostraTransiti = true;
    if(this.opzioniSinodo.riferimentoSinodico == 'radix') {
      const sinodoObj = this.temaRenderRadix.sinodi[this.opzioniSinodo.elementoCelesteSelezionato];

      dataoraSinodo = sinodoObj.dataora;
      posizioneSinodo = new Posizione(this.temaRadix.posizione);

      renderSinodo = sinodoObj.render;
      this.lavagna.temaRenderTransiti = renderSinodo;
      this.lavagna.temaRenderSinastria = null;
      this.opzioni.mostraSinastria = false;
      this.temaSinodo = undefined;
    } else if(this.temaRenderTransiti){
      const sinodoObj = this.temaRenderTransiti.sinodi[this.opzioniSinodo.elementoCelesteSelezionato];

      dataoraSinodo = sinodoObj.dataora;
      posizioneSinodo = new Posizione(this.temaTransiti.posizione);
    
      renderSinodo = sinodoObj.render;
      if(this.opzioniSinodo.visualizza == 'transito+sinodo'){
        this.lavagna.temaRenderTransiti = this.temaRenderTransiti;
        this.lavagna.temaRenderSinastria = renderSinodo;
        this.opzioni.mostraSinastria = true;
      } else {
        this.lavagna.temaRenderTransiti = renderSinodo;
        this.lavagna.temaRenderSinastria = null;
        this.opzioni.mostraSinastria = false;
      }
    }
    this.temaSinodo = new Tema({
      nome: `Sinodo ${this.opzioniSinodo.elementoCelesteSelezionato} su Radix`,
      data: dataoraSinodo.split(" ")[0],
      ora: dataoraSinodo.split(" ")[1],
      orario_sconosciuto: false,
      posizione: posizioneSinodo
    });
    //console.log(renderSinodo);
  }
  

  // #############
  // # SINASTRIA #
  // #############
  apriModalSinastria() {
    this.dialogRef = this.dialog.open(this.sinastriaDialog, {
      width: '400px',
      disableClose: true
    })
  }

  onSinastriaDialogCalcola($event: {render:TemaRender, tema:Tema}) {
    this.temaSinastria = $event.tema;
    this.temaRenderSinastria = $event.render;
    this.lavagna.temaRenderSinastria = this.temaRenderSinastria;
    this.opzioni.mostraSinastria = true;

    this.chiudiDialog();
  }

  // ##############
  // # Riv.Solare #
  // ##############
  initRivSolare(){
    if(!this.posizioneRivSolare) {
      this.posizioneRivSolare = new Posizione(this.temaRadix.posizione);
    }

    var riv = moment(this.temaRadix.data);
    if(this.annoRivSolare==undefined) {
      riv.set('year',moment().year());
      if(riv.diff(moment()) <= 0)
        riv.add(1,'year');

      this.annoRivSolare = parseInt(riv.format("YYYY"));
    }
    this.calcolaDataoraRivSolareDellAnno();
  }
  chiudiRivSolare() {
    this.lavagna.temaRenderRadix = this.temaRenderRadix;
    this.lavagna.temaRenderSinastria = this.temaRenderSinastria;
  }

  private _calcolaDataoraRivSolareDellAnno() {
    const anno = this.annoRivSolare;
    const posizione = this.posizioneRivSolare;
    const tz = posizione?.getTz();
    if(anno && tz) {
      this.AstroCalcsService.getDataoraRivoluzioneSolare(
        this.temaRadix.getDataoraUtc(),
        posizione,
        this.annoRivSolare
      ).subscribe((res:{dataora,render})=>{
        console.log(res);
        const dataora_m = moment.utc(res.dataora).tz(tz);
        const {data,ora} = {
          data:dataora_m.format("YYYY-MM-DD"), 
          ora:dataora_m.format("HH:mm:ss")
        };
        this.annoRivSolareMap = this.annoRivSolareMap || {};
        this.annoRivSolareMap[anno] = {
          data,ora,
          posizioni: [{
            lat: posizione.getLat(),
            lng: posizione.getLng(),
            render: res.render
          }]
        } ;

        const temaRivSolare = new Tema({
          data: data,
          ora: ora,
          posizione: posizione
        });
        this.temaRivSolare = temaRivSolare;
        this.lavagna.temaRenderRadix = res.render;
      });
    }
  }
  calcolaDataoraRivSolareDellAnno = debounce(this._calcolaDataoraRivSolareDellAnno.bind(this), 500);

  private _renderRivSolare(){
    const temaRivSolare = this.temaRivSolare;
    const annoRiv = this.annoRivSolare;

    if(temaRivSolare) {
      const dataora_utc = temaRivSolare.getDataoraUtc();
      temaRivSolare.posizione = new Posizione(this.posizioneRivSolare);
      const latRiv = temaRivSolare.posizione.getLat();
      const lngRiv = temaRivSolare.posizione.getLng();
      const m_dataora_locale_riv = moment.utc(dataora_utc).tz(temaRivSolare.posizione.getTz());
      temaRivSolare.data = m_dataora_locale_riv.format("YYYY-MM-DD");
      temaRivSolare.ora = m_dataora_locale_riv.format("HH:mm:ss");

      this.renderTema(temaRivSolare).pipe(take(1)).subscribe((temaRivRender:TemaRender) => {
        this.lavagna.temaRenderRadix = temaRivRender;
        this.annoRivSolareMap[annoRiv].posizioni.push({
          lat: latRiv,
          lng: lngRiv,
          render: temaRivRender
        });
        this.temaRivSolare = temaRivSolare;
        console.log(this.annoRivSolare);
      });
    }
  }
  renderRivSolare = debounce(this._renderRivSolare.bind(this), 300);

  onAnnoRivSolareChange(){
    if(this.rivSolareCheckInputs()){
      if(this.annoRivSolareMap[this.annoRivSolare]) {
        this.temaRivSolare = this.temaRivSolare || new Tema();
        this.temaRivSolare.data = this.annoRivSolareMap[this.annoRivSolare].data;
        this.temaRivSolare.ora = this.annoRivSolareMap[this.annoRivSolare].ora;

        const posizioniAnno = this.annoRivSolareMap[this.annoRivSolare].posizioni;
        let match = false;
        const latRiv = this.posizioneRivSolare.getLat();
        const lngRiv = this.posizioneRivSolare.getLng();
        for(let i in posizioniAnno) {
          const p = posizioniAnno[i];
          if(p.lat === latRiv && p.lng === lngRiv) {
            console.log(p);
            this.lavagna.temaRenderRadix = p.render;
            match = true;
            break;
          }
        }
        if(match === false) {
          this.renderRivSolare();
        }
      } else {
        this.calcolaDataoraRivSolareDellAnno();
      }
    }
  }

  onPosRivSolareChange(){
    if(this.rivSolareCheckInputs()){
      if(this.annoRivSolareMap[this.annoRivSolare]) {
        this.temaRivSolare = this.temaRivSolare || new Tema();
        this.temaRivSolare.data = this.annoRivSolareMap[this.annoRivSolare].data;
        this.temaRivSolare.ora = this.annoRivSolareMap[this.annoRivSolare].ora;

        const posizioniAnno = this.annoRivSolareMap[this.annoRivSolare].posizioni;
        let match = false;
        const latRiv = this.posizioneRivSolare.getLat();
        const lngRiv = this.posizioneRivSolare.getLng();
        for(let i in posizioniAnno) {
          const p = posizioniAnno[i];
          if(p.lat === latRiv && p.lng === lngRiv) {
            this.lavagna.temaRenderRadix = p.render;
            match = true;
            break;
          }
        }
        if(match === false) {
          this.renderRivSolare();
        }
      } else {
        this.calcolaDataoraRivSolareDellAnno();
      }
    }
  }

  rivSolareCheckInputs() {
    if(
      this.posizioneRivSolare
      &&(
        this.posizioneRivSolare.usa_posizione_manuale
        && this.posizioneRivSolare.posizione_manuale
        && isFinite(this.posizioneRivSolare.posizione_manuale.lat)
        && isFinite(this.posizioneRivSolare.posizione_manuale.lng)
        && this.posizioneRivSolare.posizione_manuale.tz
        ||
        !this.posizioneRivSolare.usa_posizione_manuale
        && this.posizioneRivSolare.citta_id
      )
      && isFinite(this.annoRivSolare)
      && this.annoRivSolare > 1900 && this.annoRivSolare < 2100
    ){
      return true
    }
    return false;
  }

  chiudiSelettoreLuogoMappa(event) {
    console.log(event);
    if(event) {
      this.temaRivSolare = event.tema;
      this.temaRenderRivSolare = event.render;
      this.posizioneRivSolare = new Posizione(event.tema.posizione);
    }
    this.mostraSelettoreLuogoMappa = false;
  }

  // #########
  // # Altro #
  // #########

  public getTzOffset(tema:Tema) {
    if(tema) {
      return moment.tz(tema.data+" "+tema.ora,tema.posizione.getTz()).utcOffset()/60;
    } else {
      return 0;
    }
  }

  public getGMTVal(tema:Tema) {
    if(tema) {
      var offs:any = this.getTzOffset(tema);
      offs = Math.round(offs * 10) / 10
      if(offs >= 0) {
        offs = '+'+offs;
      }
      return offs;
    } else {
      return '';
    }
  }

  public isDST(tema:Tema) {
    return moment.tz(tema.data+" "+tema.ora,tema.posizione.getTz()).isDST();
  }

  public encodeUri(uri) {
    return encodeURI(uri);
  }

  public getDegMinSec(grado) {
    var g = Math.trunc(grado%360);
    var m = Math.abs(Math.trunc((grado*60)%60))
    var s = Math.abs(Math.trunc((((grado*60)%60)*100)%100))

    var r =
      (''+Math.abs(g)).padStart(2,'0') + '°'
    + (''+m).padStart(2,'0') + '\''
    + (''+s).padStart(2,'0') + '\'\''
    ;
    return r;
  }

  public padNomeCase(i) {
    var r = (''+i).padStart(2,'0');
    return r;
  }

  public ngOnChanges(changes):void {}
}
