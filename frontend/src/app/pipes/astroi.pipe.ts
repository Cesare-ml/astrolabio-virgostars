
import { Pipe, PipeTransform } from '@angular/core';
import { getSegnoDaGradi, getSegnoDaIndice } from '../utils/astrology-utils';

@Pipe({
  name: 'astroiSegno',
})
export class AstroiSegnoPipe implements PipeTransform {
  transform(value: number, type: 'i' | 'deg' = 'i', classesIcon: 'mono small' | '' = ''): any {
    if (value == null) return null;
    const segno = type === 'deg'
      ? getSegnoDaGradi(value)
      : getSegnoDaIndice(value);

    // Output HTML: icona + nome
    return `<i class="astroi ${classesIcon} ${segno.icona}"></i>`;
  }
}
