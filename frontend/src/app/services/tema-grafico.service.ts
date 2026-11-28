// tema-grafico.service.ts
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class TemaGraficoService {
  private currentTemaGrafico: string = 'light';

  private temaGraficoSubject = new BehaviorSubject<string>('light'); // Valore predefinito
  temaGrafico$ = this.temaGraficoSubject.asObservable(); // Observable per i componenti

  constructor() {
    const savedTemaGrafico = localStorage.getItem('temaGrafico');
    if (savedTemaGrafico) {
      this.setTemaGrafico(savedTemaGrafico);
    } else {
      this.setSistemaTemaGrafico();
    }

    // Ascolta i cambiamenti del sistema
    const systemTemaGraficoMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    systemTemaGraficoMediaQuery.addEventListener('change', (e) => {
      this.setTemaGrafico(e.matches ? 'dark' : 'light');
    });
  }

  setTemaGrafico(temaGrafico: string): void {
    this.temaGraficoSubject.next(temaGrafico); // Aggiorna il valore dell'osservabile
    this.currentTemaGrafico = temaGrafico;
    document.body.classList.remove('light-theme', 'dark-theme');
    document.body.classList.add(temaGrafico+'-theme');
    localStorage.setItem('temaGrafico', temaGrafico);
  }

  setSistemaTemaGrafico(): void {
    const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.setTemaGrafico(isDarkMode ? 'dark' : 'light');
  }

  getTemaGrafico(): string {
    return this.currentTemaGrafico;
  }
}
