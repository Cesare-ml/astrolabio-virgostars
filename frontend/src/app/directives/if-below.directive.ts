import {
  Directive,
  Input,
  TemplateRef,
  ViewContainerRef,
  OnDestroy,
} from '@angular/core';
import { BreakpointService } from '../services/breakpoint.service';

@Directive({
  selector: '[ifBelow]',
  standalone: true,
})
export class IfBelowDirective implements OnDestroy {
  private hasView = false;
  private mediaQueryList: MediaQueryList | null = null;
  private listener: (() => void) | null = null;

  constructor(
    private tpl: TemplateRef<any>,
    private vcr: ViewContainerRef,
    private bp: BreakpointService
  ) {}

  @Input('ifBelow') set breakpoint(bpName: keyof typeof this.bp['breakpoints']) {
    if (this.mediaQueryList && this.listener) {
      this.mediaQueryList.removeEventListener('change', this.listener);
    }

    const width = this.bp['breakpoints'][bpName] - 1;
    this.mediaQueryList = window.matchMedia(`(max-width: ${width}px)`);

    const updateView = () => {
      if (this.mediaQueryList!.matches && !this.hasView) {
        this.vcr.createEmbeddedView(this.tpl);
        this.hasView = true;
      } else if (!this.mediaQueryList!.matches && this.hasView) {
        this.vcr.clear();
        this.hasView = false;
      }
    };

    updateView();
    this.listener = () => updateView();
    this.mediaQueryList.addEventListener('change', this.listener);
  }

  ngOnDestroy() {
    if (this.mediaQueryList && this.listener) {
      this.mediaQueryList.removeEventListener('change', this.listener);
    }
  }
}
