import {Component, ViewEncapsulation, OnInit, TemplateRef, Input, Output, EventEmitter, ElementRef, ViewChild, AfterViewInit, Inject, OnDestroy, HostListener, DOCUMENT} from '@angular/core';


import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatDialog, MatDialogRef, MatDialogModule} from '@angular/material/dialog';


import {TemaLocalDB} from 'grafici-astrologici';

import moment from 'moment-timezone';
import { CommonModule } from '@angular/common';


@Component({
        selector: 'app-info-tema',
        templateUrl: './info-tema.component.html',
        styleUrls: ['./info-tema.component.sass'],
        imports: [
        MatToolbarModule,
        MatButtonModule,
        MatIconModule,
        MatTooltipModule,
        MatDialogModule,
        MatButtonToggleModule,
        CommonModule
    ]
})
export class InfoTemaComponent implements OnInit {
    @Input() tema:TemaLocalDB;
    @Input() soloPosizione = false;

    public constructor() {}

    public ngOnInit(): void {}
    public ngOnDestroy(): void {}

    public getTzOffset(tema:TemaLocalDB) {
        if(tema) {
        return moment.tz(tema.data+" "+tema.ora,tema.posizione.getTz()).utcOffset()/60;
        } else {
        return 0;
        }
    }

    public getGMTVal(tema:TemaLocalDB) {
        if(tema) {
        var offs:any = this.getTzOffset(tema);
        offs = Math.round(offs * 10) / 10
        if(offs >= 0) {
            offs = '+'+offs;
        }
        return offs;
        } else {
        return '';
        }
    }

    public isDST(tema:TemaLocalDB) {
        return moment.tz(tema.data+" "+tema.ora,tema.posizione.getTz()).isDST();
    }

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

    public padNomeCase(i) {
        var r = (''+i).padStart(2,'0');
        return r;
    }

    public ngOnChanges(changes):void {}
}
