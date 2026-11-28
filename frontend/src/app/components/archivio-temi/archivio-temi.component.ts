import { Component,OnInit, Output, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';

import { TemiService } from '../../services/temi.service';

import { EventEmitter } from '@angular/core';

import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import Fuse from 'fuse.js'

@Component({
    selector: 'app-archivio-temi',
    templateUrl: './archivio-temi.component.html',
    imports: [
        ReactiveFormsModule,
        FormsModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        MatTableModule,
        MatButtonModule,
        MatInputModule,
        MatFormFieldModule,
        MatIconModule,
        MatProgressSpinnerModule
    ],
    styleUrls: ['./archivio-temi.component.sass']
})
export class ArchivioTemiComponent implements OnInit {
  temi: any[] = [];
  caricamentoTemiInCorso = false;

  filtroNome: string = '';
  filtroGruppo: string = '';

  @Output() temaSelezionato = new EventEmitter<any>();
  loading: boolean = false;

  private  fuse: any;
  private fuseOptions = {
    // isCaseSensitive: false,
    // includeScore: false,
    // ignoreDiacritics: false,
    // shouldSort: true,
    // includeMatches: false,
    // findAllMatches: false,
    // minMatchCharLength: 1,
    // location: 0,
    // threshold: 0.6,
    // distance: 100,
    // useExtendedSearch: false,
    // ignoreLocation: false,
    // ignoreFieldNorm: false,
    // fieldNormWeight: 1,
    keys: ['nome', 'data'], // i campi su cui cercare
    threshold: 0.3
};

  constructor(private temiService: TemiService, private router: Router) {}

  ngOnInit() {
    this.caricaTemi();
  }

  onTemaClick(tema) {
    if(this.loading) return;

    this.loading = true;
    this.temiService.getTema(tema.id).subscribe({
      next: (t: any) => {
        this.temaSelezionato.emit(t);
      },
      error: (err: any) => {
        console.error('Errore nel caricamento del tema', err);
      },
      complete: () => {
        this.loading = false;
      }
    });
    
  }

  get temiFiltrati(): any[] {
    if (!this.filtroNome && !this.filtroGruppo) return this.temi;

    let searchString = this.filtroNome;
    if (this.filtroGruppo) searchString += ' ' + this.filtroGruppo;

    // esegue la ricerca fuzzy
    const results = this.fuse.search(searchString);

    // mappa solo gli item originali ordinati per rilevanza
    return results.map(result => result.item);
  }

  caricaTemi(): void {
    this.caricamentoTemiInCorso = true;
    this.temiService.getTemi().subscribe({
      next: (temi: any) => {
        this.temi = temi;
        this.caricamentoTemiInCorso = false;
        this.fuse = new Fuse(this.temi, this.fuseOptions);
      },
      error: (err: any) => {
        console.error('Errore nel caricamento dei temi', err);
        this.caricamentoTemiInCorso = false;
      }
    });
  }
}
