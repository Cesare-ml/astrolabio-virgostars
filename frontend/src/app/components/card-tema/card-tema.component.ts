import { Component, OnInit, Input, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterModule, Router, ActivatedRoute } from '@angular/router';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import {TemaLocalDB, TemaRender} from 'grafici-astrologici';




@Component({
    selector: 'app-card-tema',
    templateUrl: './card-tema.component.html',
    styleUrls: ['./card-tema.component.sass'],
    imports: [
        CommonModule,
        RouterModule,

        MatButtonModule,
        MatIconModule,
        MatToolbarModule,
        MatTabsModule,
        MatProgressSpinnerModule,
    ],
    providers: [],
    encapsulation: ViewEncapsulation.None
})
export class CardTemaComponent implements OnInit {

    @Input() tema:TemaLocalDB;
    public constructor() {}

    ngOnInit(): void {}
    OnInit(): void {}
    
  public getDegMinSec(grado) {
    var g = Math.trunc(grado%360);
    var m = Math.abs(Math.trunc((grado*60)%60))
    var s = Math.abs(Math.trunc((((grado*60)%60)*100)%100))

    var r =
      (''+Math.abs(g)).padStart(2,'0') + '°'
    + (''+m).padStart(2,'0') + '\''
    + (''+s).padStart(2,'0') + '\'\''
    ;
    return r;
  }
  public getDegMin(grado) {
    var g = Math.trunc(grado%360);
    var m = Math.abs(Math.trunc((grado*60)%60))

    var r =
      (''+Math.abs(g)).padStart(2,'0') + '°'
    + (''+m).padStart(2,'0') + '\''
    ;
    return r;
  }
}
