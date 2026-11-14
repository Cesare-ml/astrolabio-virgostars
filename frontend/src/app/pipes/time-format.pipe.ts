import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'timeFormat',
  standalone: true
})
export class TimeFormatPipe implements PipeTransform {
  transform(value: string, format: string = 'HH:mm'): string {
    if (!value) return '';
    const [hours, minutes] = value.split(':');
    return format.replace('HH', hours).replace('mm', minutes);
  }
}
