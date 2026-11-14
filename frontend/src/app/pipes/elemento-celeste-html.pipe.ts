import { Pipe, PipeTransform } from '@angular/core';
import { ELEMENTI_CELESTI, SEGNI_ZODIACALI, getSegnoDaIndice } from '../utils/astrology-utils';

@Pipe({
  name: 'elementoCelesteHtml',
  standalone: true,
})
export class ElementoCelesteHtmlPipe implements PipeTransform {
  transform(planets: any, id: string, classIcon: 'mono' | '' = ''): string {
    if (!planets || !id || !ELEMENTI_CELESTI[id]) return '';

    const meta = ELEMENTI_CELESTI[id];
    const planetData = planets[id];
    if (!planetData) return '';

    const sign = getSegnoDaIndice(planetData.longitudeSign);

    return `
      <div class="flex gap-1 items-center">
        <i class="astroi small ${classIcon} ${meta.icona}"></i>
        <span>${meta.nome} in</span>
        <i class="astroi small ${classIcon} ${sign.icona}"></i>
        <span>${sign.nome}</span>
      </div>
    `;
  }
}
