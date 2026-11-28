import {Component, ViewEncapsulation, OnInit, TemplateRef, Input, Output, EventEmitter, ElementRef, ViewChild, AfterViewInit, Inject, OnDestroy, HostListener, DOCUMENT} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { NgSelectModule } from '@ng-select/ng-select';

import {GraficoRenderComponent} from '../grafico-render/grafico-render.component';
import { MenuSettaggiComponent } from '../menu-settaggi/menu-settaggi.component';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatDialog, MatDialogRef, MatDialogModule} from '@angular/material/dialog';

import { FormDatiTemaComponent } from '../form-dati-tema/form-dati-tema.component';

import {ConfigsService} from '../../services/configs.service';
import {TemaGraficoService} from '../../services/tema-grafico.service';
import {AstroCalcsService} from '../../services/astro/astro-calcs.service';

import {Tema,TemaRender, Posizione, defaultOpzioniGrafico, OpzioniGrafico} from 'grafici-astrologici';
import { CardTemaComponent } from '../card-tema/card-tema.component';

import {AstroiElPipe} from '../../pipes/astroi-el.pipe';

import moment from 'moment-timezone';
import { Observable } from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MenuModalitaAstrolabioComponent } from "./menu-modalita-astrolabio/menu-modalita-astrolabio.component";
import { IfAboveDirective } from '../../directives/if-above.directive';
import { IfBelowDirective } from '../../directives/if-below.directive';
import { BreakpointService } from '../../services/breakpoint.service';
import { AstrolabioService } from '../../services/astrolabio.service';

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
    selector: 'pagina-dashboard.component',
    templateUrl: './pagina-dashboard.component.html',
    styleUrls: ['./pagina-dashboard.component.sass'],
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
    GraficoRenderComponent,
    MenuSettaggiComponent,
    CardTemaComponent,
    AstroiElPipe,
    MenuModalitaAstrolabioComponent,
    IfAboveDirective,
    IfBelowDirective
],
    encapsulation: ViewEncapsulation.None
})
export class PaginaDashboardComponent implements OnInit {
  graficoDiDefault:string = 'orologio';//'orologio', 'radix+transiti', 'orologio+sizigia';


  @ViewChild('content') elementView: ElementRef;
  @ViewChild('menuSettaggi', { static: false }) menuSettaggi!: MenuSettaggiComponent;

  @ViewChild('transitiDialog') transitiDialog!: TemplateRef<any>
  dialogRef?: MatDialogRef<any>

  lavagna:{temaRenderRadix:TemaRender,temaRenderTransiti:TemaRender,temaRenderSinastria:TemaRender} = {
    temaRenderRadix: null,
    temaRenderTransiti: null,
    temaRenderSinastria: null,
  };

  initLoading = false;

  temaUtente: Tema = null;
  temaUtenteRender: TemaRender = null;

  modalitaGrafico: string = this.graficoDiDefault;

  opzioni:OpzioniGrafico = defaultOpzioniGrafico;
  _opzioniPrev = JSON.parse(JSON.stringify(this.opzioni));

  isMobile = false;

  public constructor(
    private el: ElementRef,
    private AstroCalcsService: AstroCalcsService,
    private route: ActivatedRoute,
    private router: Router,
    private temaGraficoService: TemaGraficoService,
    private ConfigsService: ConfigsService,
    private dialog: MatDialog, 
    private bp: BreakpointService,
    private AstrolabioService: AstrolabioService,
    @Inject(DOCUMENT) private document: any
  ) {
    
    this.initLoading = true;
    this.AstrolabioService.getRenders().subscribe(data => {/*
        console.log('data',data)
        this.temaRadix = data.temaRadix;
        this.opzioni.settaggi = data.settaggi;

        switch(data.modalita) {
          case 'adesso': 
            this.opzioni.mostraTransiti = false;
            break;
          case 'transiti': 
            this.opzioni.mostraTransiti = true;
            this.temaRenderTransiti = data.transitiRender;
            break;
        }

        this.initLoading = false;*/
    })
    
    this.bp.currentBreakpoint$.subscribe(({ breakpoint, isMobile }) => {
      this.isMobile = isMobile;
    });

    // Iscriviti agli aggiornamenti del tema
    //this.temaGraficoService.temaGrafico$.subscribe(temaGrafico => {
        //this.opzioni.temaGrafico = 'astrolabio';//temaGrafico;
    //});
  }

  /*
  initWithTema(tema:Tema) {
    this.temaInUso = tema;
    this.initLoading = true;
    this.SettaggiService.settaggi$.subscribe(sett=>{
      if (sett) {
        //console.log("settaggi",sett);
        this.opzioni.settaggi = sett;
    
        if(!this.temaInUsoRender) {
            //console.log("Navigazione con state:", navigation.extras.state);
            //this.temaInUsoRender = navigation.extras.state['temaRender'] || null;
            //this.lavagna.temaRenderRadix = this.temaInUsoRender;
            //this.temaSelezionato = JSON.parse(JSON.stringify(this.temaInUso));
            this.renderTema(this.temaInUso).subscribe((render)=>{
              this.temaInUsoRender = render || null;
              this.lavagna.temaRenderRadix = this.temaInUsoRender;
              //console.log(this.temaInUsoRender);
              this.initLoading = false;
            });
        } else {
          this.initLoading = false;
        }
      }
    });
  }*/

  public ngOnInit(): void {}
  public ngOnDestroy(): void {}

  vaiADomificazione() {
    // Scroll fluido fino al menu settaggi
    const el = document.getElementById('menu-settaggi');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Apri direttamente la sezione "Domificazione" (se hai previsto un metodo nel componente)
    if (this.menuSettaggi?.apriTab) {
      this.menuSettaggi.apriTab('domificazione');
    }
  }
  
  renderTema(tema:Tema): Observable<TemaRender>{
    var dataoraLocale = tema.data + ' ' + (tema.orario_sconosciuto ? '12:00:00' : tema.ora);
    // Converto al fuso orario della posizione
    var dataoraUtc = moment.tz(dataoraLocale, tema.posizione.getTz())
        .utc()
        .format('YYYY-MM-DD HH:mm:ss')
    ;
    console.log(tema);
    return this.AstroCalcsService.renderTemaByDataoraUTC(
        dataoraUtc,
        tema.posizione.getLat(),
        tema.posizione.getLng(),
        !tema.orario_sconosciuto, //calcola case
        true, //calcola sinodi
    );
  }


  // #########
  // # Altro #
  // #########

  aggiornaVariabileOpzioni() {
    this.opzioni = JSON.parse(JSON.stringify(this.opzioni));
  }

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
  ngDoCheck() {
    if(JSON.stringify(this._opzioniPrev) != JSON.stringify(this.opzioni)) {
      this._opzioniPrev = JSON.parse(JSON.stringify(this.opzioni));
      this.opzioni = JSON.parse(JSON.stringify(this.opzioni));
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
