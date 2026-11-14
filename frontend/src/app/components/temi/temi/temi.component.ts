import { Component,OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormControl, Validators, FormsModule } from '@angular/forms';

import { TemiService } from '../../../services/temi.service';

import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import Fuse from 'fuse.js';

@Component({
    selector: 'app-temi',
    templateUrl: './temi.component.html',
    imports: [
        ReactiveFormsModule,
        FormsModule,
        CommonModule,
        RouterOutlet,
        RouterModule,
        HttpClientModule,
        MatTableModule,
        MatButtonModule,
        MatInputModule,
        MatFormFieldModule,
        MatIconModule,
        MatProgressSpinnerModule
    ],
    styleUrls: ['./temi.component.sass']
})
export class TemiComponent implements OnInit {
  temi: any[] = [];
  caricamentoTemiInCorso = false;

  filtroNome: string = '';
  filtroGruppo: string = '';

  private fuse: Fuse<any>;

  constructor(private temiService: TemiService, private router: Router) {}

  ngOnInit(): void {
    this.caricaTemi();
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
      },
      error: (err: any) => {
        console.error('Errore nel caricamento dei temi', err);
        this.caricamentoTemiInCorso = false;
      }
    });
  }

  modificaTema(tema: any): void {
    this.router.navigate(['/aggiorna-tema', tema.id]);
  }

  eliminaTema(id: number): void {
    if (confirm('Sei sicuro di voler eliminare questo tema?')) {
      this.temiService.eliminaTema(id).subscribe({
        next: () => {
          console.log('Tema eliminato con successo');
          this.temi = this.temi.filter((t) => t.id !== id);
        },
        error: (err: any) => console.error('Errore durante l\'eliminazione del tema', err)
      });
    }
  }

  aggiungiTema(): void {
    this.router.navigate(['/nuovo-tema']);
  }
}
