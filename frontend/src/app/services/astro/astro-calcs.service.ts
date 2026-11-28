import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject, of } from 'rxjs';
import { catchError, map, tap, takeUntil } from 'rxjs/operators';

import {Stato, Citta, Posizione} from 'grafici-astrologici';
import {Tema} from 'grafici-astrologici';
import {TemaRender} from 'grafici-astrologici';

import moment from 'moment-timezone';


import { environment } from '../../../environments/environment'; // Percorso relativo

@Injectable({
  providedIn: 'root'
})
export class AstroCalcsService {
  private serverUrl = environment.apiAstrolabioUrl;

  public utenteId: string = "0";
  //public temaCorrente:Tema;
  //public temaCorrente$:EventEmitter<Tema> = new EventEmitter<Tema>();

  private codaRichieste = {};

  public nomeToIDElementoCeleste = {
    'Sun':          0,
    'Moon':         1,
    'Mercury':      2,
    'Venus':        3,
    'Mars':         4,
    'Jupiter':      5,
    'Saturn':       6,
    'Uranus':       7,
    'Neptune':      8,
    'Pluto':        9,
    'mean Node':    10,
    'true Node':    11,
    'mean Apogee':  12,
    'osc. Apogee':  13,
    'Chiron':       15,
  };

  constructor(private http: HttpClient, private router: Router) {}

  /*
    data formato "yyyy-mm-dd"
    ora_utc formato "hh:mm:ss" o "hh:mm"
    lat, lng sono float

    ritorna {asc: }
  */
  public renderTemaByDataoraUTC(dataora_utc,lat,lng,usacase=false,calcSinodi=false): Observable<TemaRender> {

    var params = new HttpParams()
      .set("datetime",dataora_utc)
      .set("longitude",""+lng)
      .set("latitude",""+lat)
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
      .set("usacase",usacase)
      .set("calcSinodi",calcSinodi)
    ;
    
    return this.http.get<any>(this.serverUrl+"astro-calcs/tema-render/tema-natale?"+params.toString())
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }
  public renderTemaOroscopoInterattivo(dataora_utc,lat,lng): Observable<TemaRender> {

    var params = new HttpParams()
      .set("datetime",dataora_utc)
      .set("longitude",""+lng)
      .set("latitude",""+lat)
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
      .set("usacase","true")
    ;
    
    return this.http.get<any>(this.serverUrl+"astro-calcs/tema-render/oroscopo-interattivo?"+params.toString())
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }


  public renderTema(tema: Tema, nomeCodaRichieste: string): Observable<TemaRender> {

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
      .set("usacase",tema.orario_sconosciuto?"false":"true")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"astro-calcs/tema-render/tema-natale?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }
  public getDataoraRivoluzioneSolare(dataora_radix_utc:string, posizioneRiv:Posizione, annoRiv:number): Observable<any>{

    var params = new HttpParams()
      .set("datetime",dataora_radix_utc)
      .set("yearriv",""+annoRiv)
      .set("longitude",""+posizioneRiv.getLng())
      .set("latitude",""+posizioneRiv.getLat())
    ;

    return this.http.get<any>(this.serverUrl+"astro-calcs/rivoluzioni/solare?"+params.toString())
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }
  public getCaseTemaRivSolare(tema:Tema): Observable<any>{
    var params = new HttpParams()
      .set("datetime",tema.getDataoraUtc())
      .set("lat",""+tema.posizione.getLat())
      .set("lng",""+tema.posizione.getLng())
    ;

    return this.http.get<any>(this.serverUrl+"rivoluzioni/solare/case-render?"+params.toString())
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }
/*
  public getEffemeridiTestuali(tema: Tema, passoInOre): Observable<any> {

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");
    var nomeCodaRichieste = 'effemeridi-testuali';

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("passoInOre",""+passoInOre)
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"effemeridi/testuali?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }



  public getRivoluzioneLunare(tema: Tema, annoRiv:number): Observable<any>{

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("yearriv",""+annoRiv)
    ;

    if(this.codaRichieste['riv-lunare'] == undefined) {
      this.codaRichieste['riv-lunare'] = new Subject<void>();
    }
    this.codaRichieste['riv-lunare'].next();

    return this.http.get<any>(this.serverUrl+"rivoluzioni/lunare?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste['riv-lunare'])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getLuneNuove(anno:number): Observable<any>{
    var params = new HttpParams()
      .set("year",""+anno)
    ;

    if(this.codaRichieste['luneNuove'] == undefined) {
      this.codaRichieste['luneNuove'] = new Subject<void>();
    }
    this.codaRichieste['luneNuove'].next();

    return this.http.get<any>(this.serverUrl+"sinodi/lunazioni?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste['luneNuove'])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getPartiArabe(tema:Tema,domificazioneSelezionata): Observable<any>{
    var nomeCodaRichieste = 'parti-arabe';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("houseSystem",""+domificazioneSelezionata)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"parti-arabe?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            return response.data;
          }
        )
      )
      ;
  }

  public getAscendenze(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'ascendenze';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"astrology/ascendenze?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            var r = response.data;
            var assi = ['AS','DS','MC','IC'];

            for(var nome in r) {
              for(var i=0; i<assi.length; i++) {
                r[nome][assi[i]].datetime =
                  moment.utc( r[nome][assi[i]].datetime )
                  .tz(tema.posizione.getTz())
                  .format("YYYY-MM-DD HH:mm:ss")
                ;
              }
            }
            return r;
          }
        )
      )
      ;
  }


  public getLunazioniErmetiche(tema: Tema, settaggi): Observable<any>{
    var nomeCodaRichieste = 'lunazioniErmetiche';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var aspettiVerso = [];
    for(var nomeElCeleste in settaggi.elementiCelesti){
      var elCeleste = settaggi.elementiCelesti[nomeElCeleste];
      if(elCeleste.att && elCeleste.aspVerso) {
        aspettiVerso.push(nomeElCeleste);
      }
    }
    aspettiVerso.push('AS');
    aspettiVerso.push('DS');
    aspettiVerso.push('MC');
    aspettiVerso.push('IC');

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planets",aspettiVerso.join(','))
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"luna/lunazioni-ermetiche?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            var r = response.data;
            if(r) {
              var k = ['primaDellaNascita','dopoDellaNascita','tutte'];
              for(var ki=0; ki<k.length; ki++) {
                for(var i=0; i<r.lunazioni[k[ki]].length; i++) {
                  r.lunazioni[k[ki]][i].dataora =
                    moment.utc( r.lunazioni[k[ki]][i].dataora )
                    .tz(tema.posizione.getTz())
                    .format("YYYY-MM-DD HH:mm:ss")
                  ;
                  r.lunazioni[k[ki]][i].render.dataora =
                    moment.utc( r.lunazioni[k[ki]][i].render.dataora )
                    .tz(tema.posizione.getTz())
                    .format("YYYY-MM-DD HH:mm:ss")
                  ;
                }
              }

              r.novilunio.dataora =
                moment.utc( r.novilunio.dataora )
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;

              r.novilunio.render.dataora =
                moment.utc( r.novilunio.render.dataora )
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;

              r.novilunioSucc.dataora =
                moment.utc( r.novilunioSucc.dataora )
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;

              console.log(r);
              return r;
            }
          }
        )
      )
      ;
  }

  public getAstrologiaOraria(tema: Tema, nomeElCeleste, settaggi): Observable<any>{
    var nomeCodaRichieste = 'astrologia-oraria';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var aspettiVerso = [];
    for(var n in settaggi.elementiCelesti){
      var elCeleste = settaggi.elementiCelesti[n];
      if(elCeleste.att && elCeleste.aspVerso) {
        aspettiVerso.push(n);
      }
    }
    aspettiVerso.push('AS');
    aspettiVerso.push('DS');
    aspettiVerso.push('MC');
    aspettiVerso.push('IC');

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planets",aspettiVerso.join(','))
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    var obj = [{"dataora":"1969-10-11 12:15:00","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Sun"},{"dataora":"1969-10-12 08:06:01","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Moon"},{"dataora":"1969-10-12 16:58:52","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"AS"},{"dataora":"1969-10-17 04:47:51","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1969-10-17 14:35:35","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1969-10-17 20:58:36","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1969-10-18 05:21:28","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1969-10-19 17:57:33","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"IC"},{"dataora":"1969-10-22 09:05:15","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1969-10-22 09:33:00","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1969-10-25 15:26:16","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"DS"},{"dataora":"1969-10-25 16:57:11","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1969-10-25 18:51:13","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1969-10-30 15:46:32","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1969-11-01 06:31:52","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1969-11-02 16:44:38","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"MC"},{"dataora":"1969-11-05 15:46:21","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1969-11-05 17:52:56","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1969-11-05 22:37:34","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1969-11-06 13:08:30","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"},{"dataora":"1969-11-07 18:05:21","radixOTransito":"r","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1969-11-08 04:22:10","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1969-11-08 12:25:19","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1969-11-09 15:48:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"},{"dataora":"1971-10-11 12:15:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Sun"},{"dataora":"1971-10-12 08:06:01","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Moon"},{"dataora":"1971-10-12 16:58:52","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"AS"},{"dataora":"1971-10-17 04:47:51","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1971-10-17 14:35:35","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1971-10-17 20:58:36","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1971-10-18 05:21:28","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1971-10-19 17:57:33","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"IC"},{"dataora":"1971-10-22 09:05:15","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1971-10-22 09:33:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1971-10-25 15:26:16","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"DS"},{"dataora":"1971-10-25 16:57:11","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1971-10-25 18:51:13","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1971-10-30 15:46:32","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1971-11-01 06:31:52","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1971-11-02 16:44:38","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"MC"},{"dataora":"1971-11-05 15:46:21","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1971-11-05 17:52:56","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1971-11-05 22:37:34","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1971-11-06 13:08:30","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"},{"dataora":"1971-11-07 18:05:21","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1971-11-08 04:22:10","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1971-11-08 12:25:19","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1971-11-09 15:48:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"},{"dataora":"1972-10-11 12:15:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Sun"},{"dataora":"1972-10-12 08:06:01","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Moon"},{"dataora":"1972-10-12 16:58:52","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"AS"},{"dataora":"1972-10-17 04:47:51","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1972-10-17 14:35:35","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1972-10-17 20:58:36","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mars"},{"dataora":"1972-10-18 05:21:28","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Perigee"},{"dataora":"1972-10-19 17:57:33","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"IC"},{"dataora":"1972-10-22 09:05:15","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1972-10-22 09:33:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node"},{"dataora":"1972-10-25 15:26:16","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"DS"},{"dataora":"1972-10-25 16:57:11","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1972-10-25 18:51:13","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Saturn"},{"dataora":"1972-10-30 15:46:32","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1972-11-01 06:31:52","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"osc. Apogee"},{"dataora":"1972-11-02 16:44:38","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"MC"},{"dataora":"1972-11-05 15:46:21","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1972-11-05 17:52:56","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"true Node Sud"},{"dataora":"1972-11-05 22:37:34","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1972-11-06 13:08:30","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"},{"dataora":"1972-11-07 18:05:21","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1972-11-08 04:22:10","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Jupiter"},{"dataora":"1972-11-08 12:25:19","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Venus"},{"dataora":"1972-11-09 15:48:00","radixOTransito":"t","nomeAspetto":"congiunzione","nomeElCeleste":"Mercury"}];


    var obs = new Observable((subscriber)=>{
      setTimeout(() => {
        subscriber.next(obj);
      }, 1000);
    });
    return obs;
  }

  public getOrePlanetarieOraPianeta(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'ore-planetarie-ora-pianeta';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
    ;

    if(!this.codaRichieste[nomeCodaRichieste]) {
      console.log('nuova codaRichieste',nomeCodaRichieste);
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();
    console.log('codaRichieste next',nomeCodaRichieste);

    return this.http.get<any>(this.serverUrl+"ore-planetarie/ora?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            return response.pianeta;
          }
        )
      )
      ;
  }

  public getOrePlanetarie(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'ore-planetarie';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
    ;

    if(!this.codaRichieste[nomeCodaRichieste]) {
      console.log('nuova codaRichieste',nomeCodaRichieste);
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();
    console.log('codaRichieste next',nomeCodaRichieste);

    return this.http.get<any>(this.serverUrl+"ore-planetarie?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            var r = response.data;

            r.dataora   = moment.utc(r.dataora)       .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.alba      = moment.utc(r.alba)          .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.tramonto  = moment.utc(r.tramonto)      .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.albaSucc  = moment.utc(r.albaSucc) .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");

            for(var i=0; i<r.dh.diurne.length; i++) {
              r.dh.diurne[i].dataora =
                moment.utc(r.dh.diurne[i].dataora)
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            for(var i=0; i<r.dh.notturne.length; i++) {
              r.dh.notturne[i].dataora =
                moment.utc(r.dh.notturne[i].dataora)
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            return r;
          }
        )
      )
      ;
  }
  public getOrePlanetarieCompleto(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'ore-planetarie-completo';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planets","0,1,2,3,4,5,6,7,8,9,10,11,12,13,15")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      console.log('nuova codaRichieste',nomeCodaRichieste);
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();
    console.log('codaRichieste next',nomeCodaRichieste);

    return this.http.get<any>(this.serverUrl+"ore-planetarie/completo?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(
          response => {
            var r = response.data;

            //Ascendenze
            var assi = ['AS','MC'];

            for(var nome in r.ascendenze) {
              for(var i=0; i<assi.length; i++) {
                r.ascendenze[nome][assi[i]].datetime =
                  moment.utc( r.ascendenze[nome][assi[i]].datetime )
                  .tz(tema.posizione.getTz())
                  .format("YYYY-MM-DD HH:mm:ss")
                ;
              }
            }

            //Ore planetarie
            r.orePlanetarie.dataora   = moment.utc(r.orePlanetarie.dataora)  .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.alba      = moment.utc(r.orePlanetarie.alba)     .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.tramonto  = moment.utc(r.orePlanetarie.tramonto) .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.albaSucc  = moment.utc(r.orePlanetarie.albaSucc) .tz(tema.posizione.getTz()) .format("YYYY-MM-DD HH:mm:ss");

            for(var i=0; i<r.orePlanetarie.dh.diurne.length; i++) {
              r.orePlanetarie.dh.diurne[i].dataora =
                moment.utc(r.orePlanetarie.dh.diurne[i].dataora)
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            for(var i=0; i<r.orePlanetarie.dh.notturne.length; i++) {
              r.orePlanetarie.dh.notturne[i].dataora =
                moment.utc(r.orePlanetarie.dh.notturne[i].dataora)
                .tz(tema.posizione.getTz())
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            return r;
          }
        )
      )
      ;
  }

  public getWebsiteOrePlanetarieComplete(citta:Citta) {

    return this.http.get<Tema>(`${this.serverUrl}ws/${citta.nome}`)
      .pipe(
        catchError(this.handleError<any>('getWebsiteOrePlanetarieComplete', [])),
        map(
          response => {
            var r = response.data;

            r.dataora   = moment.utc(r.dataora).tz(citta.tz).format("YYYY-MM-DD HH:mm:ss");

            //Ascendenze
            var assi = ['AS','MC'];

            for(var nome in r.ascendenze) {
              for(var i=0; i<assi.length; i++) {
                r.ascendenze[nome][assi[i]].datetime =
                  moment.utc( r.ascendenze[nome][assi[i]].datetime )
                  .tz(citta.tz)
                  .format("YYYY-MM-DD HH:mm:ss")
                ;
              }
            }

            //Ore planetarie
            r.orePlanetarie.dataora   = moment.utc(r.orePlanetarie.dataora)  .tz(citta.tz) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.alba      = moment.utc(r.orePlanetarie.alba)     .tz(citta.tz) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.tramonto  = moment.utc(r.orePlanetarie.tramonto) .tz(citta.tz) .format("YYYY-MM-DD HH:mm:ss");
            r.orePlanetarie.albaSucc  = moment.utc(r.orePlanetarie.albaSucc) .tz(citta.tz) .format("YYYY-MM-DD HH:mm:ss");

            for(var i=0; i<r.orePlanetarie.dh.diurne.length; i++) {
              r.orePlanetarie.dh.diurne[i].dataora =
                moment.utc(r.orePlanetarie.dh.diurne[i].dataora)
                .tz(citta.tz)
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            for(var i=0; i<r.orePlanetarie.dh.notturne.length; i++) {
              r.orePlanetarie.dh.notturne[i].dataora =
                moment.utc(r.orePlanetarie.dh.notturne[i].dataora)
                .tz(citta.tz)
                .format("YYYY-MM-DD HH:mm:ss")
              ;
            }
            return r;
          }
        )
      )
    ;
  }

  public getSinodo(tema: Tema, nomePianeta, nomeFase): Observable<any>{
    var nomeCodaRichieste = 'sinodo';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
      .set("phase",nomeFase)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"sinodi/singolo?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getSinodoPrecOrSucc(tema: Tema, nomePianeta, isFindNext:boolean, ntimes:Number): Observable<any>{
    var nomeCodaRichieste = 'sinodo-prev-succ';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
      .set("findNext",isFindNext?'true':'false')
      .set("ntimes",''+ntimes)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"sinodi/nav?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getSinodoPrecOrSucc', [])),
        map(response => response.data)
      )
    ;
  }

  public getAmpollaAsseCasaSegnoPrecOrSucc(tema: Tema, nomePianeta, lngDest, lngDestR, isFindNext:boolean, ntimes:Number): Observable<any>{
    var nomeCodaRichieste = 'assecasasegno-prev-succ';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
      .set("lngDest",lngDest)
      .set("lngDestR",lngDestR)
      .set("findNext",isFindNext?'true':'false')
      .set("ntimes",''+ntimes)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"ampolla/ingressi/nav?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getAmpollaAsseCasaSegnoPrecOrSucc', [])),
        map(response => response.data)
      )
    ;
  }

  public getAmpollaCongSaturnoPrecOrSucc(tema: Tema, nomePianeta, isFindNext:boolean, ntimes:Number): Observable<any>{
    var nomeCodaRichieste = 'congsaturno-prev-succ';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
      .set("findNext",isFindNext?'true':'false')
      .set("ntimes",''+ntimes)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"ampolla/congiunzioni-saturno/nav?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getAmpollaAsseCasaSegnoPrecOrSucc', [])),
        map(response => response.data)
      )
    ;
  }

  public getAmpollaCongiunzione(tema: Tema, nomePianeta, lngDest,lngDestInMotoRetrogrado,isPrevisioneFutura): Observable<any>{
    var nomeCodaRichieste = 'ampolla-ingressi-asse-casa';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
      .set("posLng",""+tema.posizione.getLng())
      .set("posLat",""+tema.posizione.getLat())
      .set("lngDest",lngDest)
      .set("lngDestR",lngDestInMotoRetrogrado)
      .set("isFuturePrediction",isPrevisioneFutura?"true":"false")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"ampolla?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getAmpollaCongiunzioniSaturnoPianeta(tema: Tema, nomePianeta): Observable<any>{
    var nomeCodaRichieste = 'ampolla-congiunzioni-saturno-pianeta';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");

    var params = new HttpParams()
      .set("datetime",datetime)
      .set("planetName",nomePianeta)
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"ampolla/congiunzioni-saturno?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getTransitiSinodici(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'transiti-sinodici';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planetsNames","Sun,Moon,Mercury,Venus,Mars,Jupiter,Saturn,Uranus,Neptune,Pluto,mean Node,true Node,mean Node Sud,true Node Sud,osc. Apogee,osc. Perigee,true Apogee,true Perigee")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"sinodi/transiti?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getFasiSinodiche(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'fasi-sinodiche';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planetsNames","Sun,Moon,Mercury,Venus,Mars,Jupiter,Saturn,Uranus,Neptune,Pluto")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"sinodi/fasi?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getFasiSinodicheLatitudinali(tema: Tema): Observable<any>{
    var nomeCodaRichieste = 'transiti-sinodici-latitudinali';

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("planetsNames","Moon,Mercury,Venus,Mars,Jupiter")
    ;

    if(this.codaRichieste[nomeCodaRichieste] == undefined) {
      this.codaRichieste[nomeCodaRichieste] = new Subject<void>();
    }
    this.codaRichieste[nomeCodaRichieste].next();

    return this.http.get<any>(this.serverUrl+"sinodi/latitudini/fasi?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste[nomeCodaRichieste])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }

  public getStelleFisse(tema: Tema, domificazioneSelezionata): Observable<any>{

    var datetimeObj = moment.tz(tema.data + " " + tema.ora, tema.posizione.getTz());
    var datetime = datetimeObj.utc().format("YYYY-MM-DD HH:mm:ss");


    var params = new HttpParams()
      .set("datetime",datetime)
      .set("longitude",""+tema.posizione.getLng())
      .set("latitude",""+tema.posizione.getLat())
      .set("housesys",domificazioneSelezionata)
    ;

    if(this.codaRichieste['stelle-fisse'] == undefined) {
      this.codaRichieste['stelle-fisse'] = new Subject<void>();
    }
    this.codaRichieste['stelle-fisse'].next();

    return this.http.get<any>(this.serverUrl+"stelle?"+params.toString())
      .pipe(
        takeUntil(this.codaRichieste['stelle-fisse'])
      )
      .pipe(
        catchError(this.handleError('getChartData', [])),
        map(response => response.data)
      )
    ;
  }
*/

  private handleError<T>(operation = 'operation', result?: T) {
    return (error: any): Observable<T> => {

      if(error.error?.status == 401) {
        this.router.navigate(['/401']);
      }


      // TODO: send the error to remote logging infrastructure
      console.error(error); // log to console instead

      // TODO: better job of transforming error for user consumption
      //this.log(operation + ' failed: ' + error.message);

      // Let the app keep running by returning an empty result.
      return of(result as T);
    };
  }
}
