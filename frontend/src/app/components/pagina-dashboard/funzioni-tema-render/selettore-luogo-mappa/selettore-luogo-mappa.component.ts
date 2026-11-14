import {Component, OnInit, Input, Output, EventEmitter, ViewChild, ElementRef} from '@angular/core';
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


import {Tema, TemaRender, Posizione} from 'grafici-astrologici';

import {take} from 'rxjs/operators';

import moment from 'moment-timezone';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { AstroiElPipe } from 'frontend/src/app/pipes/astroi-el.pipe';

import * as L from 'leaflet';
import { debounce } from 'lodash';
import { AstroCalcsService } from 'frontend/src/app/services/astro/astro-calcs.service';

import tzlookup from 'tz-lookup';

@Component({
  selector: 'app-selettore-luogo-mappa',
  templateUrl: './selettore-luogo-mappa.component.html',
  styleUrls: ['./selettore-luogo-mappa.component.sass'],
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

        MatButtonToggleModule,

        AstroiElPipe,
    ],
    standalone: true
})
export class SelettoreLuogoMappaComponent implements OnInit {

  private map!: L.Map;
  mouseLat;
  mouseLng;

  temaRenderRiv=undefined;

  @Input() opzioni; //opzioni.settaggi.domificazione_selezionata

  @Input() temaRenderRadix:TemaRender;
  @Input() dataoraUtcRiv: string;
  @Input() posizioneRivIniziale: Posizione;

  _posizioneRiv:Posizione = null;
  @Input() set posizioneRiv(p:Posizione){ 
    if(p) {
      this._posizioneRiv = new Posizione(p);
    }
  }
  get posizioneRiv():Posizione { return this._posizioneRiv; }
  
  @Output() chiudiEvent:EventEmitter<null|{tema:Tema, render:TemaRender}> = new EventEmitter<null|{tema:Tema, render:TemaRender}>();

  public constructor(
    private AstroCalcsService: AstroCalcsService
  ) {}

  ngAfterViewInit(): void {
    this.initMap();
  }
  
  private initMap(): void {

    // 🌍 Crea i diversi stili di base
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 10,
      attribution: '&copy; OpenStreetMap'
    });
/*
    const toner = L.tileLayer('https://stamen-tiles-{s}.a.ssl.fastly.net/toner/{z}/{x}/{y}.png', {
      maxZoom: 10,
      attribution: '&copy; Stamen Design'
    });

    const watercolor = L.tileLayer('https://stamen-tiles-{s}.a.ssl.fastly.net/watercolor/{z}/{x}/{y}.jpg', {
      maxZoom: 10,
      attribution: '&copy; Stamen Design'
    });
*/
    
    this.map = L.map('map', {
      center: [41.8992, 12.5450], // Roma
      layers: [osm], // stile di default
      zoom: 4,                 // Zoom iniziale
      minZoom: 2,               // Zoom minimo (opzionale)
      maxZoom: 10               // Zoom massimo (opzionale)
    });

    // 🔘 Aggiungi controllo per cambiare stile
    /*
    const baseMaps = {
      'OpenStreetMap': osm,
      'Toner': toner,
      'Watercolor': watercolor
    };

    L.control.layers(baseMaps).addTo(this.map);*/

    // Evento mousemove
    this.map.on('mousemove', (e: L.LeafletMouseEvent) => {
      this.mouseLat = e.latlng.lat;
      this.mouseLng = e.latlng.lng;
      this.renderRivSolare();
    });
    
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.onMapClick(e);
    });
  }

  async getNomePosDatLatLng(lat,lng) {
    let place = '';
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
      );
      const data = await response.json();
      console.log(data);
      if(data.address?.city) {
        place = `${data.address.city}, ${data.address.country}`;
      } else if(data.address?.town) {
        place = `${data.address.town}, ${data.address.country}`;
      } else if(data.address?.village) {
        place = `${data.address.village}, ${data.address.country}`;
      } else {
        place = data.display_name || 'Sconosciuto';
      }
    } catch (err) {
      console.error('Errore nel reverse geocoding:', err);
    }
    return place;
  }

  async onMapClick(e: L.LeafletMouseEvent) {
    const lat = e.latlng.lat;
    const lng = e.latlng.lng;
    const tzIana = tzlookup(lat, lng); 
    const nomeLuogo = await this.getNomePosDatLatLng(lat,lng);

    const posizioneRiv = new Posizione({
      usa_posizione_manuale: true,
      posizione_manuale: {
        nome: nomeLuogo,
        lat: lat,
        lng: lng,
        tz: tzIana
      }
    });
    const m_dataoraLocaleRiv = moment.utc(this.dataoraUtcRiv).tz(tzIana);
    const temaRivSolare = new Tema({
      data: m_dataoraLocaleRiv.format('YYYY-MM-DD'),
      ora: m_dataoraLocaleRiv.format('HH:mm:ss'),
      posizione: posizioneRiv,
    });

    this.AstroCalcsService.renderTemaByDataoraUTC(
      m_dataoraLocaleRiv.format('YYYY-MM-DD HH:mm:ss'),
      lat,
      lng,
      true, //calcola case
      false, //calcola sinodi
    ).pipe(take(1)).subscribe((temaRenderRiv:TemaRender) => {
      this.chiudiEvent.emit({tema: temaRivSolare, render:temaRenderRiv})
    });
  }

  private _renderRivSolare(){
    this.AstroCalcsService.renderTemaByDataoraUTC(
      this.dataoraUtcRiv,
      this.mouseLat,
      this.mouseLng,
      true, //calcola case
      false, //calcola sinodi
    ).pipe(take(1)).subscribe((temaRenderRiv:TemaRender) => {
      this.temaRenderRiv = temaRenderRiv;
    });
  }
  renderRivSolare = debounce(this._renderRivSolare.bind(this), 180);

  public getSegnoPos(segno){
    var pos = Number(segno)-1;
    pos = pos*30 - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];

    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public checkAscendenzaSuSegno(segno) {
    if(this.temaRenderRiv) {
      var pos = Number(segno)-1;
      var segnoAsc = Math.trunc(this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ascendant/30);
      return pos==segnoAsc;
    }
  }
  public checkMediocieloSuSegno(segno) {
    if(this.temaRenderRiv) {
      var pos = Number(segno)-1;
      var segnoMc = Math.trunc(this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].mc/30);
      return pos==segnoMc;
    }
  }
  public checkDiscendenteSuSegno(segno) {
    if(this.temaRenderRiv) {
      var pos = Number(segno)-1;
      var segnoMc = Math.trunc(this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ds/30);
      return pos==segnoMc;
    }
  }
  public checkFondocieloSuSegno(segno) {
    if(this.temaRenderRiv) {
      var pos = Number(segno)-1;
      var segnoMc = Math.trunc(this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ic/30);
      return pos==segnoMc;
    }
  }

  public getAscendentePos(){
    var pos = this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ascendant - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];
    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }
  public getMCPos(){
    var pos = this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].mc - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];
    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public getDSPos(){
    var pos = this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ds - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];
    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public getICPos(){
    var pos = this.temaRenderRiv.houses[this.opzioni.settaggi.domificazione_selezionata].ic - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];
    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public getCasaPos(temaRender,casaNth,offset) {
    //console.log(this.opzioni.settaggi);
    var pos = temaRender.houses[this.opzioni.settaggi.domificazione_selezionata].house[casaNth] - offset;
    while(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public getPianetaRivPos(nomePianeta) {
    var pos = this.temaRenderRiv.planets[nomePianeta].longitude - this.temaRenderRadix.houses[this.opzioni.settaggi.domificazione_selezionata].house[0];

    if(pos<0)
      pos+=360;
    pos = pos/3.6;

    return pos+"%";
  }

  public isPianetaRivRetr(nomePianeta) {
    return this.temaRenderRiv.planets[nomePianeta].longitudeSpeed < 0;
  }
/*
  public renderTemaRiv() {
    if(this.anno && this.temaRiv && this.temaRadix) {
      var lngRiv;
      var latRiv;
      if(!this.temaRiv.usaPosizioneManuale) {
        lngRiv = this.temaRiv.posizione.lng;
        latRiv = this.temaRiv.posizione.lat;
      } else {
        lngRiv = this.temaRiv.posizioneManuale.lng;
        latRiv = this.temaRiv.posizioneManuale.lat;
      }
    }
  }
*/

/*
  onMouseUp(event) {
    this.isMouseDown = false;
    if(this.isMouseMoved == true) {
      this.aggiornaPosizioniInRender();
    } else {
      if(event.target.className == 'citta') {
        var citta = this.posizioniInRender[event.target.dataset.index];
        this.posizioneRiv.usaPosizioneManuale = false;
        this.posizioneRiv.posizione = citta;
      } else {
        this.calcMousLngLatPosition(event);
        this.posizioneRiv.posizioneManuale = {
          "lat": this.mouseLat,
          "lng": this.mouseLng,
          "tz": "UTC"
        };
        this.posizioneRiv.usaPosizioneManuale = true;
      }

      var posizioneRivCopy = new Posizione();
      posizioneRivCopy._id_posizione = this.posizioneRiv._id_posizione;
      posizioneRivCopy.posizione = this.posizioneRiv.posizione;
      posizioneRivCopy.posizioneManuale = this.posizioneRiv.posizioneManuale;
      posizioneRivCopy.usaPosizioneManuale = this.posizioneRiv.usaPosizioneManuale;

      //this.posizioneRiv = JSON.parse(JSON.stringify(this.posizioneRiv));
      this.posizioneRivChange.emit(posizioneRivCopy);
      this.indietroClick();
    }
  }*/
/*
  onMouseScroll(event) {
    var scale = event.wheelDeltaY/240;
    SelettoreLuogoMappaComponent.mappaScaleRatio += scale;
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.min(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.maxScaleRatio);
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.max(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.minScaleRatio);

    this.aggiornaPosizioniInRender();
  }

  public zoomInClick() {
    SelettoreLuogoMappaComponent.mappaScaleRatio += 3.5;
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.min(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.maxScaleRatio);
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.max(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.minScaleRatio);
    this.aggiornaPosizioniInRender();
  }

  public zoomOutClick() {
    SelettoreLuogoMappaComponent.mappaScaleRatio -= 3.5;
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.min(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.maxScaleRatio);
    SelettoreLuogoMappaComponent.mappaScaleRatio = Math.max(SelettoreLuogoMappaComponent.mappaScaleRatio,SelettoreLuogoMappaComponent.minScaleRatio);
    this.aggiornaPosizioniInRender();
  }

  public zoomResetClick() {
    SelettoreLuogoMappaComponent.mappaScaleRatio = 1;
    this.aggiornaPosizioniInRender();
  }*/

  public indietroClick() {
    this.chiudiEvent.emit();
  }
/*
  public aggiornaPosizioniInRender() {
    
    var minLng = -180;
    var maxLng = 180;
    var minLat = -90;
    var maxLat = 90;

    var rect = this.mappaElement.nativeElement.getBoundingClientRect();
    minLng = -(360*rect.left)/rect.width - 180;
    maxLng = 360*(rect.width - (rect.right - window.innerWidth))/rect.width - 180;

    minLat = 180*(rect.height - (rect.bottom - window.innerHeight))/rect.height - 90;
    maxLat = -(180*rect.top)/rect.height - 90;

    minLat *= -1;
    maxLat *= -1;

    var minPop = 0;
    if(SelettoreLuogoMappaComponent.mappaScaleRatio < SelettoreLuogoMappaComponent.maxScaleRatio) {
      minPop = 200000/(SelettoreLuogoMappaComponent.mappaScaleRatio*SelettoreLuogoMappaComponent.mappaScaleRatio/10);
    }

    var render = [];
    for(var i=0; i<this.posizioni.length; i++) {
      if(
        this.posizioni[i].lng >= minLng
        && this.posizioni[i].lng <= maxLng
        && this.posizioni[i].lat >= minLat
        && this.posizioni[i].lat <= maxLat
        && this.posizioni[i].pop > minPop
      ) {
        render.push(this.posizioni[i]);
      }
    }
    //console.log('citta in render: ',render.length);
    this.posizioniInRender = render;
  }
    */
/*
  public calcMousLngLatPosition(e) {
    // Get the bounding rectangle of target
    const rect = this.mappaElement.nativeElement.getBoundingClientRect();

    // Mouse position
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    this.mouseLng = x*360/rect.width - 180;
    this.mouseLat = -y*180/rect.height + 90;
  }*/
/*
  onMappaMouseMove(e) {
    this.calcMousLngLatPosition(e);
    this.updatetemaRenderRiv(this.mouseLng,this.mouseLat);
  }*/
/*
  public updatetemaRenderRiv(lngRiv,latRiv) {
    if(this.temaRadix && this.anno) {
      this.TemiService.getRivoluzioneSolare(this.temaRadix.data, this.temaRadix.ora,this.anno,this.temaRadix.getTz()).subscribe(dataora=>{

        var tema = new Tema();
        var indexOfSpazio = dataora.indexOf(' ');
        tema.data = dataora.substr(0,indexOfSpazio);
        tema.ora = dataora.substr(indexOfSpazio+1);
        tema.orariosconosciuto = false;
        tema.posizioneManuale = {
          lat: latRiv,
          lng: lngRiv,
          tz: 'UTC'
        };
        tema.usaPosizioneManuale = true;

        this.TemiService.renderTema(tema,'temaRenderRiv-mappa').subscribe(render => {
          this.temaRenderRiv = render;
        });

        //console.log(this.temaRenderRiv);
      });
    }
  }*/

  public ngOnInit(): void {}
  public ngOnChanges(changes):void {}
  public onChange():void{}
}
