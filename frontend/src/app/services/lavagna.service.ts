import * as THREE from 'three';
import {ElementRef, Injectable, NgZone, OnDestroy} from '@angular/core';
import {Tema} from '../models/tema.model';
import {TemaRender} from '../models/tema-render.model';

import {CartaAstraleCreaScena} from '../renderers/@carta-astrale/carta-astrale.renderer';
//import {ElementiRender} from '../renderers/elementi.renderer';
//import {LatitudiniRender} from '../renderers/latitudini.renderer';
//import {OrePlanetarieRender} from '../renderers/ore-planetarie.renderer';
//import {CosmocentricaRender} from '../renderers/cosmocentrica.renderer';
//import {GestoreEventiMouse} from '../renderers/_gestore-eventi-mouse';

@Injectable({providedIn: 'root'})
export class LavagnaService implements OnDestroy {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private scene: THREE.Scene;
  private light: THREE.AmbientLight;

  private frameId: number = null;
  private renderRequestedBeforeInit = false;
  public isInizializzato = false;

  public constructor(private ngZone: NgZone) {}

  public ngOnDestroy(): void {
    if (this.frameId != null) {
      cancelAnimationFrame(this.frameId);
    }
  }

  public inizializzaLavagna(canvas: ElementRef<HTMLCanvasElement>): void {
    // The first step is to get the reference of the canvas element from our HTML document
    this.canvas = canvas.nativeElement;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,    // transparent background
      antialias: true, // smooth edges
      //premultipliedAlpha:true
    });
    this.renderer.setSize(this.canvas.width, this.canvas.height);

    // create the scene
    this.scene = new THREE.Scene();
    //this.scene.background = new THREE.Color( 0x1f1a17 );

    this.camera = new THREE.PerspectiveCamera(
      75, this.canvas.width / this.canvas.height, 0.1, 1000
    );
    this.camera.position.z = 3.5;

    // soft white light
    //this.light = new THREE.AmbientLight(0xffffff);
    //this.light.position.z = 1;


    this.scene.add(this.camera);
    //this.scene.add(this.light);

    //GestoreEventiMouse.gem.initMouseMove(this.canvas, this.camera);

    this.isInizializzato = true;
    if (this.renderRequestedBeforeInit) {
      this.renderRequestedBeforeInit = false;
      this.render();
    }
    this.animate();
  }

  public disegnaScena(
    temaRender:TemaRender,
    temaRenderTransiti:TemaRender,
    temaRenderSinastria:TemaRender,
    grafico:string,
    opzioni:any
  ) {
    if(temaRender == null)
      return;

    this.scene = new THREE.Scene();
    //this.scene.background = new THREE.Color( 0x1f1a17 );
    this.scene.add(this.camera);
    //this.scene.add(this.light);

    var disegno = null;

    switch (grafico) {
      /*
      case 'elementi':
        disegno = ElementiRender.creaScena(temaRender,opzioni);
        break;

      case 'latitudini':
        disegno = LatitudiniRender.creaScena(temaRender,temaRenderTransiti,temaRenderSinastria,opzioni);
        break;


      case 'cosmocentrica':
        disegno = CosmocentricaRender.creaScena(temaRender,opzioni);
        break;

      case 'ore-planetarie':
        disegno = OrePlanetarieRender.creaScena(temaRender,opzioni);
        break;

      case 'carta-astrale':*/
      default:
        disegno = CartaAstraleCreaScena(temaRender,temaRenderTransiti,temaRenderSinastria,opzioni);
        break;
    }

    this.scene.add(disegno);
    console.log("render",temaRender,opzioni);
    this.render();
  }

  public animate(): void {
    // We have to run this outside angular zones,
    // because it could trigger heavy changeDetection cycles.
    this.ngZone.runOutsideAngular(() => {
      if (document.readyState !== 'loading') {
        this.render();
      } else {
        window.addEventListener('DOMContentLoaded', () => {
          this.render();
        });
      }

      window.addEventListener('resize', () => {
        this.resize();
      });
    });
  }
/*
  public render(): void {

    this.frameId = requestAnimationFrame(() => {
      this.render();
    });
    //GestoreEventiMouse.gem.check();
    this.renderer.render(this.scene, this.camera);
  }*/
  public render(): void {
    console.log("render");
    if (!this.isInizializzato) {
      this.renderRequestedBeforeInit = true;
      return;
    }
      console.log("render ok");
    this.renderer.render(this.scene, this.camera);
  }

  public resize(): void {
    const width = this.canvas.width;
    const height = this.canvas.height;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
  }
}
