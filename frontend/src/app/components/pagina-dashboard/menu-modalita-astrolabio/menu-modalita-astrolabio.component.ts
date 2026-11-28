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

import {AstroCalcsService} from '../../../services/astro/astro-calcs.service';

import {Tema,TemaRender, Posizione, OpzioniGrafico} from 'grafici-astrologici';
import { CardTemaComponent } from '../../card-tema/card-tema.component';

import {AstroiElPipe} from '../../../pipes/astroi-el.pipe';

import moment from 'moment-timezone';
import { Observable, take, finalize, tap } from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { InfoTemaComponent } from '../info-tema/info-tema.component';
import { SelettoreLuogoComponent } from '../../selettore-luogo/selettore-luogo.component';

import { IfAboveDirective } from 'frontend/src/app/directives/if-above.directive';

@Component({
    selector: 'app-menu-modalita-astrolabio',
    templateUrl: './menu-modalita-astrolabio.component.html',
    styleUrls: ['./menu-modalita-astrolabio.component.sass'],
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
        SelettoreLuogoComponent
    ],
    standalone: true,
    encapsulation: ViewEncapsulation.None
})
export class MenuModalitaAstrolabioComponent implements OnInit {

  @ViewChild('content') elementView: ElementRef;

  @ViewChild('temaRadixDialog') temaRadixDialog!: TemplateRef<any>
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


  modalitaGrafico: 'orologio' | 'radix+transiti' | 'transiti+sizigia' = 'orologio';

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
  tabStrumentoClick(nomeMod) {
    const modPrec = this.modalitaGrafico;

    if(modPrec != nomeMod) {
      this.modalitaGrafico = nomeMod;
/*
      switch(modPrec) {
        case 'riv.solare':
          this.chiudiRivSolare();
          break;
      }*/

      switch(nomeMod) {
        case 'orologio':
          
          break;
        case 'radix+transiti':
          this.apriModalTemaRadix();
          break;
        case 'transiti+sizigia':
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
/*
  onTransitiDialogCalcola($event: {render:TemaRender|null, tema:Tema}) {
    this.temaTransiti = $event.tema;
    if($event.render) {
      this.temaRenderTransiti = $event.render;
      this.opzioni.mostraTransiti = true;
      if(this.modalitaGrafico=='t.sinodici'){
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
  }*/

  chiudiDialog() {
    this.dialogRef?.close()
  }

  // #####################
  // # TRANSITI SINODICI #
  // #####################

  
  // #########
  // # RADIX #
  // #########
  apriModalTemaRadix() {
    this.dialogRef = this.dialog.open(this.temaRadixDialog, {
      width: '400px',
      disableClose: true
    })
  }

  onTemaRadixDialogCalcola($event: {render:TemaRender, tema:Tema}) {
    this.temaRadix = $event.tema;
    this.temaRenderRadix = $event.render;
    this.lavagna.temaRenderRadix = this.temaRenderRadix;

    this.chiudiDialog();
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
