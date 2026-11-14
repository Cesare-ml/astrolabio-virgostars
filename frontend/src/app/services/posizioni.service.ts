import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable,of } from 'rxjs';
import { map,catchError, } from 'rxjs/operators';

import {Tema} from 'grafici-astrologici';

import { environment } from '../../environments/environment'; // Percorso relativo

@Injectable({
  providedIn: 'root'
})
export class PosizioniService {
  private serverUrl = environment.apiAstrolabioUrl+"/";

  constructor(private http: HttpClient) {}

  public getPosizioni(): Observable<any>{
    return this.http.get<any>(`${this.serverUrl}posizioni/`)
      .pipe(
        catchError(this.handleError<any>('getPosizioni', [])),
        map(response => response.data.posizioni)
      )
    ;
  }
  public getPosizioniRidotte(): Observable<any>{
    return this.http.get<any>(`${this.serverUrl}posizioni/ridotte`)
      .pipe(
        catchError(this.handleError<any>('getPosizioni', [])),
        map(response => response.data.posizioni)
      )
    ;
  }
  public getStati(): Observable<any>{
    return this.http.get<any>(`${this.serverUrl}posizioni/stati`)
      .pipe(
        catchError(this.handleError<any>('getStati', [])),
        map(response => response.data.stati)
      )
    ;
  }
  public getCittaDaStato(stato,cerca): Observable<any[]>{
    return this.http.get<any>(`${this.serverUrl}posizioni/${stato}/${cerca}`)
      .pipe(
        catchError(this.handleError<any>('getCittaDaStato', [])),
        map(response => {
            var posizioni = response.data.posizioni;
            console.log(posizioni);
            //posizioni.sort((a, b) => (a.citta > b.citta) ? 1 : -1);
            return posizioni;
          }
        )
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
