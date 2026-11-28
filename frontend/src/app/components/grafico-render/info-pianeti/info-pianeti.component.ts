import {Component, ViewEncapsulation, OnInit, Input, Output, EventEmitter, ElementRef, ViewChild, AfterViewInit, Inject, OnDestroy, HostListener, DOCUMENT} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';

import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { NgSelectModule } from '@ng-select/ng-select';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';

import { faExpand,faCompress } from '@fortawesome/free-solid-svg-icons';

@Component({
    selector: 'info-pianeti',
    templateUrl: './info-pianeti.component.html',
    styleUrls: ['./info-pianeti.component.sass'],
    imports: [
        ReactiveFormsModule,
        FormsModule,
        NgSelectModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        HttpClientModule,
        FontAwesomeModule,
        MatToolbarModule,
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
        MatButtonToggleModule,
        MatTabsModule
    ]
})
export class InfoPianetiComponent implements OnInit {

  faExpand = faExpand;
  faCompress = faCompress;

  selectedTabIndex = 0;

  temi = {
    'radix': {},
    'transiti': {},
    'sinastria': {}
  };
  tipoTema = 'radix';
  _domificazioneSelezionata;

  @Input() opzioni;

  @Input() set domificazioneSelezionata(dom) {
    this._domificazioneSelezionata = dom;
  }
  get domificazioneSelezionata() {
    return this._domificazioneSelezionata;
  }

  @Input() set temaRadix(ps){
    this.temi.radix = ps;
  }
  @Input() set temaTransiti(ps){
    if(!ps && this.tipoTema == 'transiti')
      this.tipoTema = 'radix';
    this.temi.transiti = ps;
  }
  @Input() set temaSinastria(ps){
    if(!ps && this.tipoTema == 'sinastria')
      this.tipoTema = 'radix';
    this.temi.sinastria = ps;
  }

  mostraDiPiu = false;

  nomiRidottiSegni = ['Ari','Tor','Gem','Can','Leo','Ver','Bil','Sco','Sag','Cap','Acq','Pes'];
  assiIDToObjPropertyId = {
    'AS': "ascendant", 'MC': 'mc', 'DS': 'ds', 'IC': 'ic'
  };

  ordineElementiCelesti = [
    'Sun',
    'Moon',
    'Mercury',
    'Venus',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
    'Pluto',
    //'Chiron',
    //'true Node',
    'mean Node',
    'mean Node Sud',
    'osc. Apogee',
    'osc. Perigee',
    'mean Apogee',
    'mean Perigee',

    'Daimon',
    'Tyche',
    'Ananke',
    'Basis',
    'Eros',
    'Hermes',
    'Tolma',
    'Nike',
    'Nemesi',
  ];

  ordineElementiCelestiTabCoordinate = [
    'Sun',
    'Moon',
    'Mercury',
    'Venus',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
    'Pluto',
    //'Chiron',
    //'true Node',
    'mean Node',
    'mean Node Sud',
    'osc. Apogee',
    'osc. Perigee',
    'mean Apogee',
    'mean Perigee',
  ];

  public constructor() {}

  onTabChange(index: number) {
    const tabKeys = Object.keys(this.temi).filter(k => this.temi[k]);
    this.tipoTema = tabKeys[index] as 'radix' | 'transiti' | 'sinastria';
    // oppure, se vuoi essere più esplicito:
    // if (index === 0) this.tipoTema = 'radix';
    // else if (index === 1) this.tipoTema = 'transiti';
    // else if (index === 2) this.tipoTema = 'sinastria';
  }

  public getDegSegnoMinSec(grado) {
    var r = '';
    if(!isNaN(Number(grado))){
      grado = Number(grado);
      var grado30 = grado%30;
      var segno = Math.trunc(grado/30)%12;

      var g = Math.trunc(grado30);
      var m = Math.abs(Math.trunc((grado30*60)%60))
      var s = Math.abs(Math.trunc((((grado30*60)%60)*100)%100))

      r =
        (''+g).padStart(2,'0') + '° '
      + this.nomiRidottiSegni[segno] + ' '
      + (''+m).padStart(2,'0') + '\' '
      + (''+s).padStart(2,'0') + '\'\' '
      ;
    }
    return r;
  }

  public getDegMinSec(grado) {
    var r = '';
    if(!isNaN(Number(grado))){
      grado = Number(grado);
      var g = Math.trunc(grado%360);
      var m = Math.abs(Math.trunc((grado*60)%60))
      var s = Math.abs(Math.trunc((((grado*60)%60)*100)%100))

      var r =
        (''+g).padStart(2,'0') + '° '
      + (''+m).padStart(2,'0') + '\' '
      + (''+s).padStart(2,'0') + '\'\' '
      ;
    }
    return r;
  }

  public toggleHighlight(el) {
    var classes = el.className.split(" ");
    var index = classes.findIndex(
      (e) => e == "highlight"
    );
    console.log(index);
    if(index > -1) {
      classes.splice(index, 1);
    } else {
      classes.push('highlight');
    }
    console.log(classes);
    el.className = classes.join(' ');
  }

  public getDeg30MinSec(grado) {
    return this.getDegMinSec(grado%30);
  }

  public getCasaDaLng(tema,lng) {
    //console.log(this.domificazioneSelezionata,tema.houses);
    var casaRet:any=false;
    if(this.domificazioneSelezionata && tema.houses) {
      var casePos = tema.houses[this.domificazioneSelezionata].house;
      lng = lng%360;
      for(var i=0; i<12; i++) {
        if(
          casePos[i]<casePos[(i+1)%12]
          && casePos[i] <=lng && lng < casePos[(i+1)%12]
          ||
          casePos[i]>casePos[(i+1)%12]
          && (casePos[i]<=lng || lng<casePos[(i+1)%12])
        ) {
          casaRet=i;
          break;
        }
      }
    }
    return casaRet;
  }

  public padNomeCase(i) {
    var r = (''+i).padStart(2,'0');
    return r;
  }

  public ngOnInit(): void {}
  public ngOnChanges(changes):void {}
  public onChange():void{}

}
