import { Component, ElementRef, OnInit, ViewChild, Input, ViewEncapsulation } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { NgSelectModule } from '@ng-select/ng-select';

import { concat, Observable, of, Subject  } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';

import { faChevronLeft } from '@fortawesome/free-solid-svg-icons';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatMomentDateModule } from '@angular/material-moment-adapter';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { SelettoreLuogoComponent } from '../../selettore-luogo/selettore-luogo.component';

import {TemiService} from '../../../services/temi.service';

import {Tema} from 'grafici-astrologici';
import {TemaForm} from 'grafici-astrologici';
import {Citta} from 'grafici-astrologici';

import { MAT_DATE_LOCALE, DateAdapter, MAT_DATE_FORMATS } from '@angular/material/core';
import { MomentDateAdapter, MAT_MOMENT_DATE_ADAPTER_OPTIONS } from '@angular/material-moment-adapter';

import moment from 'moment';
import 'moment/locale/it';
moment.locale('it'); // Imposta italiano come default

export const MY_DATE_FORMATS = {
  parse: { dateInput: 'DD/MM/YYYY' },
  display: {
    dateInput: 'DD/MM/YYYY',
    monthYearLabel: 'MMM YYYY',
    dateA11yLabel: 'LL',
    monthYearA11yLabel: 'MMMM YYYY',
  },
};


@Component({
    selector: 'aggiorna-tema',
    templateUrl: './aggiorna-tema.component.html',
    styleUrls: ['./aggiorna-tema.component.sass'],
    imports: [
        SelettoreLuogoComponent,
        ReactiveFormsModule,
        FormsModule,
        NgSelectModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        HttpClientModule,
        FontAwesomeModule,
        MatFormFieldModule,
        MatInputModule,
        MatDatepickerModule,
        MatMomentDateModule,
        MatNativeDateModule,
        MatCheckboxModule,
        MatButtonModule,
        MatIconModule
    ],
    providers: [
      { provide: MAT_DATE_LOCALE, useValue: 'it' }, // 'it', non 'it-IT'
      {
        provide: DateAdapter,
        useClass: MomentDateAdapter,
        deps: [MAT_DATE_LOCALE, MAT_MOMENT_DATE_ADAPTER_OPTIONS]
      },
      { provide: MAT_MOMENT_DATE_ADAPTER_OPTIONS, useValue: { useUtc: true } },
      { provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS }
    ],

    encapsulation: ViewEncapsulation.None
})
export class AggiornaTemaComponent implements OnInit {
  faChevron:any = faChevronLeft;

  editTemaForm?:any;
  formModel: TemaForm = new TemaForm();
  formSubmitting:boolean = false;

  temiUtente: Tema[] = [];

  gruppi$?: Observable<string[]>;

  isNuovoTema:boolean = true;

  public constructor(
    private TemiService: TemiService,
    private route: ActivatedRoute,
    private router: Router,
    private _location: Location
  ) {

    let _id_tema = parseInt(this.route.snapshot.paramMap.get('_id_tema'));

    if(_id_tema) {
      this.isNuovoTema = false;
      this.TemiService.getTema(_id_tema).subscribe(t=>{
        console.log(t);
        this.usaTema(t);
      });
    }
    this.loadGruppi();

  }

  get diagnostic() { return JSON.stringify(this.formModel); }

  trackByFn(t: Tema) {
    return t.id;
  }

  public backClicked() {
    this._location.back();
  }

  public usaTema(t:any){
    this.formModel = t;
  }

  private loadGruppi() {
    this.gruppi$ = this.TemiService.getGruppi();
  }

  public submitEnd(temaResponseId:any) {
    this.formSubmitting = false;
    console.log('finita richiesta');
    if(temaResponseId) {
      this.router.navigate(['/tema/'+temaResponseId]);
    }
  }

  public onSubmit(f:any) {
    console.log(f);
    if(f.valid) {
      console.log('valido');
      this.formSubmitting = true;
      if(this.formModel.orario_sconosciuto) {
        this.formModel.ora = "12:00";
      }
      if(this.formModel.posizione.usa_posizione_manuale && !this.formModel.posizione.posizione_manuale!.tz) {
        this.formModel.posizione.posizione_manuale!.tz = 'utc';
      }
      if(this.isNuovoTema) {
        console.log('isnuovotema');
        console.log(this.formModel);
        this.TemiService.creaTema(this.formModel).subscribe(temaResponseId => {
          this.submitEnd(temaResponseId);
        });
      } else {
        this.TemiService.salvaTema(this.formModel).subscribe(temaResponse => {
          this.submitEnd(temaResponse.id);
        });
      }
    }
  }

  OnInit(): void {}
  ngOnInit(): void {}
}
