import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject, of } from 'rxjs';
import { catchError, map, tap, takeUntil } from 'rxjs/operators';


import moment from 'moment-timezone';

import {Tema,TemaRender} from 'grafici-astrologici';

import { environment } from '../../environments/environment'; // Percorso relativo

// models/config-api.model.ts

export type ApiDateTimeString = `${number}-${number}-${number} ${number}:${number}:${number}`;

export type GraficoModalita = "orologio" | "orologio+sizigia" | "radix+transiti";

/**
 * Non avendo qui il dettaglio delle shape dei 3 json e del render,
 * li tipizziamo come generici (ma puoi sostituirli con interfacce reali).
 */
export type SettaggiConfig = {
  inversione_in_australe: boolean;
  modalita_adesso_posizione: {
    citta: any;
  };
  // ...altre proprietà
  [k: string]: unknown;
};

export interface GraficoConfig {
  interval_sec: number;
  modalita: GraficoModalita;
}

export interface ConfigGetResponse {
  config: {
    settaggi: SettaggiConfig;
    grafico: GraficoConfig;
    temaUtente: Tema;
  };

  renders: {
    adesso: {
      tema: Tema;
      render: TemaRender;
    };
    sizigia: {
      tema: Tema;
      render: TemaRender;
    };
    temaUtente: {
      tema: Tema;
      render: TemaRender | null;
    };
  };

  /**
   * Questi due campi dipendono dalla modalita.
   * - orologio: radixRender presente, transitiRender assente
   * - orologio+sizigia: entrambi presenti
   * - radix+transiti: entrambi presenti
   */
  radixRender: TemaRender;
  transitiRender?: TemaRender;
}

@Injectable({
  providedIn: 'root'
})
export class AstrolabioService {
  private serverUrl = environment.apiAstrolabioUrl+"/";


  constructor(private http: HttpClient, private router: Router) {}

  /*
    data formato "yyyy-mm-dd"
    ora_utc formato "hh:mm:ss" o "hh:mm"
    lat, lng sono float

    ritorna {asc: }
  */
  public getRenders(): Observable<ConfigGetResponse> {
    
    return this.http.get<any>(this.serverUrl+"astrolabio")
      .pipe(
        catchError(this.handleError('getRenders', [])),
        map(response => response)
      )
    ;
  }

  


  private handleError<T>(operation = 'operation', result?: T) {
    return (error: any): Observable<T> => {

      // TODO: send the error to remote logging infrastructure
      console.error(error); // log to console instead

      // TODO: better job of transforming error for user consumption
      //this.log(operation + ' failed: ' + error.message);

      // Let the app keep running by returning an empty result.
      return of(result as T);
    };
  }
}
