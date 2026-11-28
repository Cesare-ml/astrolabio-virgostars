import { Component, OnInit, ViewChild, Input, ViewEncapsulation, Output, EventEmitter } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';

import { concat, Observable, of, Subject  } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatMomentDateModule } from '@angular/material-moment-adapter';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { SelettoreLuogoComponent } from '../selettore-luogo/selettore-luogo.component';

import {AstroCalcsService} from '../../services/astro/astro-calcs.service';

import {AuthService} from '../../services/auth.service';

//import { ArchivioTemiComponent } from '../archivio-temi/archivio-temi.component';

import { FadeInOnScrollDirective } from '../../directives/fade-in-on-scroll.directive';

import {PosizioneLocalDB, TemaRender} from 'grafici-astrologici';
import {TemaLocalDB} from 'grafici-astrologici';

import { MAT_DATE_LOCALE, DateAdapter, MAT_DATE_FORMATS } from '@angular/material/core';
import { MomentDateAdapter, MAT_MOMENT_DATE_ADAPTER_OPTIONS } from '@angular/material-moment-adapter';

import {AstroiSegnoPipe} from '../../pipes/astroi.pipe'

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

// 🔹 modello form semplice
class TemaFormSemplice {
  nome: string | null = null;
  data: Date | null = null;
  ora: string = '';
  posizione: PosizioneLocalDB | null = new PosizioneLocalDB();
}

@Component({
    selector: 'app-form-dati-tema',
    templateUrl: './form-dati-tema.component.html',
    styleUrls: ['./form-dati-tema.component.sass'],
    standalone: true,
    imports: [
        SelettoreLuogoComponent,
        ReactiveFormsModule,
        FormsModule,
        NgSelectModule,
        CommonModule,
        RouterModule,
        HttpClientModule,

        MatFormFieldModule,
        MatInputModule,
        MatDatepickerModule,
        MatMomentDateModule,
        MatNativeDateModule,
        MatCheckboxModule,
        MatButtonModule,
        MatIconModule,
        MatToolbarModule,
        MatTabsModule,
        MatProgressSpinnerModule,

        //ArchivioTemiComponent,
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
export class FormDatiTemaComponent implements OnInit {
    @Input() soloPosizione = false;
    @Output() onSalva = new EventEmitter<TemaLocalDB>();

    formModel = new TemaFormSemplice();
    /*
    _tema:TemaLocalDB;
    @Input() tema(t:TemaLocalDB){
        console.log(t);
        this._tema = t;
        this.formModel.data = new Date(t.data);
        this.formModel.ora = t.ora;
        this.formModel.posizione = t.posizione;
        this.formModel.nome = t.nome;
    };*/
    temaLoading:boolean = false;

    pianeta: string = '';
    titolo: string = '';
    descrizione: string = '';

    isLoggedIn: boolean = false;

    returnUrl:string = null;

    FORM_STORAGE_KEY = 'lastForm';
    FORM_EXPIRATION_MS = 2 * 60 * 60 * 1000; // 2 ore

    public constructor(
        private astroCalcsService: AstroCalcsService,
        private route: ActivatedRoute,
        private router: Router,
        private authService: AuthService,
        private _location: Location
    ) {
        this.isLoggedIn = this.authService.isAuthenticated();
        // URL corrente con path e query params
        this.returnUrl = this.router.url;
    }

    ngOnInit(): void {}
/*
    onTemaSelezionatoDaArchivio(tema: Tema) {
        this.resetForm();
        const nuovoTema = new Tema(tema);
        if(this.eseguiIlRender) {
            this.renderTema(nuovoTema);
        } else {
            this.onCalcola.emit({render:null, tema:nuovoTema});
        }
    }*/


    public onSubmit(f:any) {
        if (!f.valid) return;
        this.temaLoading = true;

        let tema:TemaLocalDB;

        if(this.soloPosizione) {
            console.log(this.formModel.posizione)
            if(!this.formModel.posizione.citta.citta) {
                alert('Devi selezionare una citta');
            } else {
                tema = new TemaLocalDB({
                    posizione: this.formModel.posizione
                });
                this.onSalva.emit(tema);
            }
        } else {
            // Separo ore e minuti
            const [ore, minuti] = this.formModel.ora.split(':').map(Number);

            // Creo un oggetto moment con data e ora
            const m = moment(this.formModel.data)
                .set({ hour: ore, minute: minuti, second: 0, millisecond: 0 });

            if(!this.formModel.nome) {
                alert('Dai un nome al tema natale');
            } else if(!this.formModel.data) {
                alert('Seleziona una data valida');
            } else if(!this.formModel.ora) {
                alert('Imposta un orario valido');
            } else if(!this.formModel.posizione.citta.citta) {
                alert('Devi selezionare una citta');
            } else {
                tema = new TemaLocalDB({
                    nome: this.formModel.nome,
                    data: m.format('YYYY-MM-DD'),
                    ora: m.format('HH:mm:ss'),
                    posizione: this.formModel.posizione
                })
                this.onSalva.emit(tema);
            }
        }

        this.temaLoading = false;
        
    }

    OnInit(): void {}
}
