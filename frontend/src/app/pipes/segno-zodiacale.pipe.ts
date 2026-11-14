
import { Pipe, PipeTransform } from '@angular/core';
import { getSegnoDaGradi, getSegnoDaIndice } from '../utils/astrology-utils';

@Pipe({
  name: 'segnoZodiacale',
})
export class segnoZodiacalePipe implements PipeTransform {
  transform(value: number, type: 'i' | 'deg' = 'i'): any {
    if (value == null) return null;
    return type === 'deg'
      ? getSegnoDaGradi(value)
      : getSegnoDaIndice(value);
  }
}
