import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { BehaviorSubject, fromEvent, Subscription } from 'rxjs';
import { debounceTime, map, startWith } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class BreakpointService implements OnDestroy {
  private breakpoints = {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    '2xl': 1536,
  } as const;

  private resizeSub!: Subscription;

  private currentBpSubject = new BehaviorSubject<{
    breakpoint: keyof typeof this.breakpoints;
    isMobile: boolean;
  }>({
    breakpoint: this.getCurrentBreakpoint(),
    isMobile: this.isBelow(this.getCurrentBreakpoint()),
  });

  currentBreakpoint$ = this.currentBpSubject.asObservable();

  constructor(private zone: NgZone) {
    // Eseguiamo il listener fuori da Angular per performance
    this.zone.runOutsideAngular(() => {
      this.resizeSub = fromEvent(window, 'resize')
        .pipe(
          debounceTime(150),
          map(() => this.getCurrentBreakpoint()),
          startWith(this.getCurrentBreakpoint())
        )
        .subscribe((bp) => {
          this.zone.run(() =>
            this.currentBpSubject.next({
              breakpoint: bp,
              isMobile: this.isBelow('md'),
            })
          );
        })
      ;
    });
  }

  private getCurrentBreakpoint(): keyof typeof this.breakpoints {
    const width = window.innerWidth;
    const sorted = Object.entries(this.breakpoints).sort((a, b) => a[1] - b[1]);
    let current: keyof typeof this.breakpoints = 'sm';
    for (const [key, min] of sorted) {
      if (width >= min) current = key as keyof typeof this.breakpoints;
    }
    return current;
  }

  isBelow(bp: keyof typeof this.breakpoints): boolean {
    const maxWidth = this.breakpoints[bp] - 1;
    return window.matchMedia(`(max-width: ${maxWidth}px)`).matches;
  }

  isAbove(bp: keyof typeof this.breakpoints): boolean {
    const minWidth = this.breakpoints[bp];
    return window.matchMedia(`(min-width: ${minWidth}px)`).matches;
  }

  ngOnDestroy() {
    if (this.resizeSub) this.resizeSub.unsubscribe();
  }
}
