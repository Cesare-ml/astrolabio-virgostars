import { Component, ViewEncapsulation, OnInit, Input, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';

import { GraficoRenderService } from 'grafici-astrologici';
import { TemaRender } from 'grafici-astrologici';

import {AstrolabioService} from '../../services/astrolabio.service';

import { defaultOpzioniGrafico, OpzioniGrafico } from 'grafici-astrologici';

import { Posizione } from 'grafici-astrologici';

@Component({
  selector: 'astrolabio',
  templateUrl: './astrolabio.component.html',
  styleUrls: ['./astrolabio.component.sass'],
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule
  ]
})
export class AstrolabioComponent implements OnInit {

  @ViewChild('rendererCanvas', { static: true })
  public rendererCanvas: ElementRef<HTMLCanvasElement>;

  public temaRender: TemaRender;
  public temaRenderTransiti: TemaRender;
  public temaRenderSinastria: TemaRender;
  public graficoInUso = "carta-astrale";

  public opzioni:OpzioniGrafico = defaultOpzioniGrafico;

  public dimensioniCanvas = {x:1200,y:1200};

  constructor(
    private GraficoRenderService: GraficoRenderService,
    private AstrolabioService: AstrolabioService
  ) {
    this.opzioni.settaggi = {"id":1,"utente_id":14,"tema_account_id":null,"skin_id":"astrolabio","domificazione_selezionata":"egizia","aspetti_attivi":{"novile":false,"sestile":true,"settile":false,"trigono":true,"quadrato":true,"quintile":false,"philunare":false,"phisolare":false,"quinconce":false,"biquintile":false,"opposizione":true,"semisestile":false,"congiunzione":true,"semiquadrato":false,"semiquintile":false,"antiparallelo":false,"parallelodideclinazione":false},"aspetti_orbite":{"novile":null,"sestile":null,"settile":null,"trigono":null,"quadrato":null,"quintile":3,"philunare":2,"phisolare":2,"quinconce":2,"biquintile":null,"opposizione":null,"semisestile":null,"congiunzione":null,"semiquadrato":3,"semiquintile":null,"antiparallelo":null,"parallelodideclinazione":null},"elementi_celesti":{"AS":{"att":true,"orb":6,"aspVerso":true},"DS":{"att":true,"orb":6,"aspVerso":true},"IC":{"att":true,"orb":6,"aspVerso":true},"MC":{"att":true,"orb":6,"aspVerso":true},"Sun":{"att":true,"orb":6,"aspVerso":true},"Eros":{"att":false,"orb":6,"aspVerso":false},"Mars":{"att":true,"orb":6,"aspVerso":true},"Moon":{"att":true,"orb":6,"aspVerso":true},"Nike":{"att":false,"orb":6,"aspVerso":false},"Basis":{"att":false,"orb":6,"aspVerso":false},"Pluto":{"att":false,"orb":6,"aspVerso":false},"Tolma":{"att":false,"orb":6,"aspVerso":false},"Tyche":{"att":false,"orb":6,"aspVerso":false},"Venus":{"att":true,"orb":6,"aspVerso":true},"Ananke":{"att":false,"orb":6,"aspVerso":false},"Chiron":{"att":false,"orb":6,"aspVerso":false},"Daimon":{"att":false,"orb":6,"aspVerso":false},"Hermes":{"att":false,"orb":6,"aspVerso":false},"Nemesi":{"att":false,"orb":6,"aspVerso":false},"Saturn":{"att":true,"orb":6,"aspVerso":true},"Uranus":{"att":false,"orb":6,"aspVerso":false},"vertex":{"att":false,"orb":6,"aspVerso":false},"Jupiter":{"att":true,"orb":6,"aspVerso":true},"Mercury":{"att":true,"orb":6,"aspVerso":true},"Neptune":{"att":false,"orb":6,"aspVerso":false},"mean Node":{"att":false,"orb":6,"aspVerso":false},"true Node":{"att":true,"orb":6,"aspVerso":true},"mean Apogee":{"att":false,"orb":6,"aspVerso":false},"osc. Apogee":{"att":true,"orb":6,"aspVerso":true},"mean Perigee":{"att":false,"orb":6,"aspVerso":false},"osc. Perigee":{"att":true,"orb":6,"aspVerso":true},"mean Node Sud":{"att":false,"orb":6,"aspVerso":false},"true Node Sud":{"att":true,"orb":6,"aspVerso":true}},"transaturnini_se_congiunti":null,"pagina_dashboard":"","modalita_adesso_posizione_id":null, "modalita_adesso_posizione":new Posizione()};
    
    this.opzioni.temaGrafico = 'astrolabio';
  }

  // ### INIT ###
  ngOnInit(): void {
    this.GraficoRenderService.inizializzaGraficoRender(this.rendererCanvas, this.dimensioniCanvas);
    this.renderTema();
  }

  // ### DISEGNA ###
  public async disegna() {
    await this.GraficoRenderService.disegnaScena(
      this.temaRender,
      this.temaRenderTransiti,
      this.temaRenderSinastria,
      this.graficoInUso,
      this.opzioni
    );
  }


  // Rendering del tema
  public renderTema(){

    console.log('graficoInUso',this.graficoInUso);
    this.AstrolabioService.getRenders().subscribe(data => {/*
        console.log('data',data)
        this.temaRender = data.radixRender;
        this.opzioni.settaggi = data.settaggi;

        switch(data.modalita) {
          case 'adesso': 
            this.opzioni.mostraTransiti = false;
            break;
          case 'transiti': 
            this.opzioni.mostraTransiti = true;
            this.temaRenderTransiti = data.transitiRender;
            break;
        }

        //console.log(this.temaRender)
        this.disegna();*/
    })
  }

  public ngOnChanges(changes):void {}
}
