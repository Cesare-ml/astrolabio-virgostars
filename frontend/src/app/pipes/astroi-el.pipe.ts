
import { Pipe, PipeTransform } from '@angular/core';
import { ELEMENTI_CELESTI } from '../utils/astrology-utils';

@Pipe({
  name: 'astroiEl',
})
export class AstroiElPipe implements PipeTransform {
  transform(elId: string, classesIcon: 'mono small' | '' = ''): any {
    if (elId == null) return null;

    if(!ELEMENTI_CELESTI[elId]) return null;

    // Output HTML: icona + nome
    return `<i class="astroi ${classesIcon} ${ELEMENTI_CELESTI[elId].icona}"></i>`;
  }
}
