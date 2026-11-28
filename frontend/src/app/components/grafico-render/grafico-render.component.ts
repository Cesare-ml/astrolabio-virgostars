import {
  Component,
  ViewEncapsulation,
  OnInit,
  Input,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { InfoPianetiComponent } from './info-pianeti/info-pianeti.component';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

import { GraficoRenderService, SkinManager, TemaRender } from 'grafici-astrologici';
import { IfAboveDirective } from "../../directives/if-above.directive";
import { IfBelowDirective } from '../../directives/if-below.directive';
import { BreakpointService } from '../../services/breakpoint.service';
import { debounceTime, fromEvent, map, startWith, Subscription } from 'rxjs';

@Component({
  selector: 'grafico-render',
  templateUrl: './grafico-render.component.html',
  styleUrls: ['./grafico-render.component.sass'],
  encapsulation: ViewEncapsulation.None,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    NgSelectModule,
    CommonModule,
    InfoPianetiComponent,
    MatIconModule,
    MatProgressSpinner,
    IfAboveDirective,
    IfBelowDirective
  ]
})
export class GraficoRenderComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('canvasWrapper') public canvasWrapper!: ElementRef<HTMLCanvasElement>;
  @ViewChild('rendererCanvas', { static: true }) public rendererCanvas!: ElementRef<HTMLCanvasElement>;

  public _temaRender!: TemaRender;
  public _temaRenderTransiti!: TemaRender;
  public _temaRenderSinastria!: TemaRender;
  public _graficoInUso = "carta-astrale";
  public _opzioni: any = { mostraInfoPianeti: false, settaggi: { domificazione_selezionata: null } };

  private panOffsetX = 0;
  private panOffsetY = 0;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchPanActive = false;
  private lastTouchX = 0;
  private lastTouchY = 0;

  private dimensioni = { x: 1200, y: 1200 };
  private zoomInit = 0.3;
  private disegnaTimeout: any;
  private bpSub!: Subscription;

  public loadingScena = false;
  public isMobile: boolean | null = null;
  public finalImage: string | null = null;

  resizeSub

  constructor(
    private GraficoRenderService: GraficoRenderService,
    private bp: BreakpointService
  ) {}

  // ### INPUTS ###
  get temaRender(): TemaRender { return this._temaRender; }
  @Input() set temaRender(t: TemaRender) { this._temaRender = t; this.scheduleDisegna(); }

  get temaRenderTransiti(): TemaRender { return this._temaRenderTransiti; }
  @Input() set temaRenderTransiti(t: TemaRender) { this._temaRenderTransiti = t; this.scheduleDisegna(); }

  get temaRenderSinastria(): TemaRender { return this._temaRenderSinastria; }
  @Input() set temaRenderSinastria(t: TemaRender) { this._temaRenderSinastria = t; this.scheduleDisegna(); }

  get graficoInUso(): string { return this._graficoInUso; }
  @Input() set graficoInUso(t: string) {
    this._graficoInUso = t;
    if (t !== 'info-pianeti') this.scheduleDisegna();
  }

  get opzioni(): any { return this._opzioni; }
  @Input() set opzioni(t: any) { if (t) this._opzioni = t; this.scheduleDisegna(); }

  getGraficoBgColor() {
    return SkinManager.skins[this.opzioni.settaggi.skin_id].bgColor;
  }

  private scheduleDisegna() {
    clearTimeout(this.disegnaTimeout);
    this.disegnaTimeout = setTimeout(() => this.disegna(), 300);
  }

  // ### INIT ###
  ngOnInit(): void {
    this.inizializzaCanvas(); // inizializza subito (desktop per default)
  }

  ngAfterViewInit(): void {
    // 🔄 Rileva i cambi di breakpoint
    this.bpSub = this.bp.currentBreakpoint$.subscribe(async ({ isMobile }) => {
      if (this.isMobile !== isMobile) {
        this.isMobile = isMobile;
        await this.switchRenderMode();
      }
    });

    
    this.resizeSub = fromEvent(window, 'resize')
      .pipe(
        debounceTime(150),
        map(() => this.initZoom()),
        startWith(this.initZoom())
      )
      .subscribe(() => {});
    ;
    this.setupInterazioniCanvas();
  }

  ngOnDestroy(): void {
    if (this.bpSub) {
      this.bpSub.unsubscribe();
    }
    if(this.resizeSub) {
      this.resizeSub.unsubscribe();
    }
  }

  // ### SWITCH TRA MODALITÀ ###
  private async switchRenderMode(): Promise<void> {
    this.loadingScena = true;
    if (this.isMobile) {
      // Passaggio a MOBILE → distrugge canvas e genera immagine
      this.finalImage = await this.GraficoRenderService.generaImmagine(
        this.temaRender,
        this.temaRenderTransiti,
        this.temaRenderSinastria,
        this.graficoInUso,
        this.opzioni,
        { x: 1080, y: 1080 },
        1
      );
    } else {
      // Passaggio a DESKTOP → re-inizializza il renderer se necessario
      this.finalImage = null;
      this.inizializzaCanvas(true);
      await this.GraficoRenderService.disegnaScena(
        this.temaRender,
        this.temaRenderTransiti,
        this.temaRenderSinastria,
        this.graficoInUso,
        this.opzioni
      );
    }
    this.loadingScena = false;
  }

  private inizializzaCanvas(force = false) {
    if (this.GraficoRenderService.isInizializzato && !force) return;
    this.GraficoRenderService.inizializzaGraficoRender(this.rendererCanvas, this.dimensioni);
    this.GraficoRenderService.setZoom(this.zoomInit);
  }

  // ### DISEGNA ###
  public async disegna() {
    if (!this.temaRender) return;

    if (!this.GraficoRenderService.isInizializzato && !this.isMobile) {
      setTimeout(() => this.disegna(), 100);
      return;
    }

    try {
      this.loadingScena = true;

      if (this.isMobile) {
        this.finalImage = await this.GraficoRenderService.generaImmagine(
          this.temaRender,
          this.temaRenderTransiti,
          this.temaRenderSinastria,
          this.graficoInUso,
          this.opzioni,
          { x: 1080, y: 1080 },
          1
        );
      } else {
        this.finalImage = null;
        await this.GraficoRenderService.disegnaScena(
          this.temaRender,
          this.temaRenderTransiti,
          this.temaRenderSinastria,
          this.graficoInUso,
          this.opzioni
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      this.loadingScena = false;
    }
  }

  // ### INTERAZIONI ###
  private setupInterazioniCanvas(): void {
    const canvasEl = this.rendererCanvas.nativeElement;
    // Drag e touch come già avevi
    canvasEl.addEventListener('mousedown', (e: MouseEvent) => {
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    canvasEl.addEventListener('mousemove', (e: MouseEvent) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.panOffsetX += dx;
      this.panOffsetY += dy;
      this.updateCanvasPan();
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    canvasEl.addEventListener('mouseup', () => (this.isDragging = false));
    canvasEl.addEventListener('mouseleave', () => (this.isDragging = false));

    // Touch (mobile non interattivo, ma utile per tablet)
    canvasEl.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length === 1) {
        this.touchPanActive = true;
        this.lastTouchX = e.touches[0].clientX;
        this.lastTouchY = e.touches[0].clientY;
      }
    }, { passive: false });

    canvasEl.addEventListener('touchmove', (e: TouchEvent) => {
      if (!this.touchPanActive || e.touches.length !== 1) return;
      e.preventDefault();
      const dx = e.touches[0].clientX - this.lastTouchX;
      const dy = e.touches[0].clientY - this.lastTouchY;
      this.panOffsetX += dx;
      this.panOffsetY += dy;
      this.updateCanvasPan();
      this.lastTouchX = e.touches[0].clientX;
      this.lastTouchY = e.touches[0].clientY;
    }, { passive: false });

    canvasEl.addEventListener('touchend', () => (this.touchPanActive = false));
    canvasEl.addEventListener('touchcancel', () => (this.touchPanActive = false));
  }

  private updateCanvasPan(): void {
    const canvasEl = this.rendererCanvas.nativeElement;
    canvasEl.style.transform = `translate(-50%, -50%) translate(${this.panOffsetX}px, ${this.panOffsetY}px)`;
  }

  // ### ZOOM ###
  zoomIn(event: MouseEvent) {
    event.stopPropagation();
    this.GraficoRenderService.zoomIn();
  }

  zoomOut(event: MouseEvent) {
    event.stopPropagation();
    this.GraficoRenderService.zoomOut();
  }

  initZoom() {
    const zv = this.getInitZoomValue();
    this.GraficoRenderService.setZoom(zv);
  }

  getInitZoomValue() {
    return (
      this.canvasWrapper.nativeElement.offsetWidth *
      this.zoomInit *
      0.9 /
      (375 * window.devicePixelRatio)
    );
  }
}
