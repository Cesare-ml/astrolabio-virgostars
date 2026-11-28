import { Component } from '@angular/core';

import { RouterOutlet, RouterModule  } from '@angular/router';

import { MAT_DATE_LOCALE } from '@angular/material/core';
import { LOCALE_ID } from '@angular/core';
import {registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { TopbarComponent } from './components/topbar/topbar.component';

registerLocaleData(localeIt);

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.sass'], // Dichiara che è un componente standalone
    imports: [
    RouterOutlet,
    RouterModule,
    TopbarComponent
],
    providers: [
        { provide: LOCALE_ID, useValue: 'it' },
        { provide: MAT_DATE_LOCALE, useValue: 'it-IT' }
    ]
})
export class AppComponent {
  constructor() {}

  ngOnInit() {}
}
