import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink  } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';

import doubleMeanings from '../../../../../../database/numerologia/numeri-doppi-significati.json';
import mirrorMeanings from '../../../../../../database/numerologia/numeri-specchio-significati.json';
import dayNumberMeanings from '../../../../../../database/numerologia/numero-giorno-significati.json';
import planetaryHourMeanings from '../../../../../../database/numerologia/ore-planetarie-significati.json';
import planetaryDayMeanings from '../../../../../../database/numerologia/giorni-planetari-significati.json';
import planetaryYearMeanings from '../../../../../../database/numerologia/anno-planetario-significati.json';
interface MeaningSection {
  title: string;
  text: string;
}

interface MeaningBlock {
  title: string;
  type?: string;
  planet?: string;
  sections: Record<string, MeaningSection>;
}

type MeaningMap = Record<string, MeaningBlock>;
type TimeType = 'double' | 'mirror';
type PlanetKey = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';

@Component({
  selector: 'app-portali-page',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
    MatDividerModule,
    MatTabsModule,
    RouterLink 
  ],
  templateUrl: './portal-meanings-page.component.html',
})
export class PortaliPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly doubleDb = doubleMeanings as MeaningMap;
  readonly mirrorDb = mirrorMeanings as MeaningMap;
  readonly dayNumberDb = this.sanitizeDb(dayNumberMeanings as MeaningMap);
  readonly planetaryHourDb = planetaryHourMeanings as MeaningMap;
  readonly planetaryDayDb = planetaryDayMeanings as MeaningMap;
  readonly planetaryYearDb = planetaryYearMeanings as MeaningMap;

  readonly portalMode = signal<TimeType>('double');
  readonly selectedTimePortalKey = signal<string>('11:11');
  readonly selectedDayNumberKey = signal<string>('8');
  readonly selectedPlanetaryHourKey = signal<PlanetKey>('Moon');
  readonly selectedPlanetaryDayKey = signal<PlanetKey>('Sun');
  readonly selectedPlanetaryYearKey = signal<PlanetKey>('Saturn');

  readonly doubleKeys = Object.keys(this.doubleDb).sort();
  readonly mirrorKeys = Object.keys(this.mirrorDb).sort(this.sortTimeKeys);
  readonly dayNumberKeys = Object.keys(this.dayNumberDb).sort((a, b) => Number(a) - Number(b));
  readonly planetKeys: PlanetKey[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  readonly activeTimeDb = computed(() =>
    this.portalMode() === 'double' ? this.doubleDb : this.mirrorDb
  );

  readonly activeTimeKeys = computed(() =>
    this.portalMode() === 'double' ? this.doubleKeys : this.mirrorKeys
  );

  readonly selectedTimePortal = computed<MeaningBlock | null>(() => {
    const db = this.activeTimeDb();
    return db[this.selectedTimePortalKey()] ?? null;
  });

  readonly selectedDayNumber = computed<MeaningBlock | null>(() => {
    return this.dayNumberDb[this.selectedDayNumberKey()] ?? null;
  });

  readonly selectedPlanetaryHour = computed<MeaningBlock | null>(() => {
    return this.planetaryHourDb[this.selectedPlanetaryHourKey()] ?? null;
  });

  readonly selectedPlanetaryDay = computed<MeaningBlock | null>(() => {
    return this.planetaryDayDb[this.selectedPlanetaryDayKey()] ?? null;
  });

  readonly selectedPlanetaryYear = computed<MeaningBlock | null>(() => {
    return this.planetaryYearDb[this.selectedPlanetaryYearKey()] ?? null;
  });

  readonly cards = computed(() => [
    {
      id: 'portale-orario',
      navLabel: 'Portale orario',
      label: this.portalMode() === 'double' ? 'Portale orario doppio' : 'Portale orario specchio',
      block: this.selectedTimePortal(),
    },
    {
      id: 'numero-giorno',
      navLabel: 'Numero giorno',
      label: 'Numero del giorno',
      block: this.selectedDayNumber(),
    },
    {
      id: 'ora-planetaria',
      navLabel: 'Ora planetaria',
      label: 'Ora planetaria',
      block: this.selectedPlanetaryHour(),
    },
    {
      id: 'giorno-planetario',
      navLabel: 'Giorno planetario',
      label: 'Giorno planetario',
      block: this.selectedPlanetaryDay(),
    },
    {
      id: 'anno-planetario',
      navLabel: 'Anno planetario',
      label: 'Anno planetario',
      block: this.selectedPlanetaryYear(),
    },
  ]);

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const timeType = params.get('timeType');
      const time = params.get('time');
      const dayNumber = params.get('dayNumber');
      const hourPlanet = params.get('hourPlanet');
      const dayPlanet = params.get('dayPlanet');
      const yearPlanet = params.get('yearPlanet');

      const nextTimeType: TimeType =
        timeType === 'mirror' ? 'mirror' : 'double';

      this.portalMode.set(nextTimeType);

      const allowedTimeKeys =
        nextTimeType === 'double' ? this.doubleKeys : this.mirrorKeys;

      this.selectedTimePortalKey.set(
        time && allowedTimeKeys.includes(time) ? time : allowedTimeKeys[0] ?? ''
      );

      this.selectedDayNumberKey.set(
        dayNumber && this.dayNumberKeys.includes(dayNumber) ? dayNumber : '8'
      );

      this.selectedPlanetaryHourKey.set(
        this.isPlanetKey(hourPlanet) ? hourPlanet : 'Moon'
      );

      this.selectedPlanetaryDayKey.set(
        this.isPlanetKey(dayPlanet) ? dayPlanet : 'Sun'
      );

      this.selectedPlanetaryYearKey.set(
        this.isPlanetKey(yearPlanet) ? yearPlanet : 'Saturn'
      );
    });
  }
    getTabLabel(section: MeaningSection): string {
        return section.title.replace('Il livello ', '').replace('La ', '');
    }
  onPortalModeChange(mode: TimeType): void {
    this.portalMode.set(mode);

    const keys = mode === 'double' ? this.doubleKeys : this.mirrorKeys;
    if (!keys.includes(this.selectedTimePortalKey())) {
      this.selectedTimePortalKey.set(keys[0] ?? '');
    }

    this.pushQueryParams();
  }

  onTimePortalChange(value: string): void {
    this.selectedTimePortalKey.set(value);
    this.pushQueryParams();
  }

  onDayNumberChange(value: string): void {
    this.selectedDayNumberKey.set(value);
    this.pushQueryParams();
  }

  onHourPlanetChange(value: PlanetKey): void {
    this.selectedPlanetaryHourKey.set(value);
    this.pushQueryParams();
  }

  onDayPlanetChange(value: PlanetKey): void {
    this.selectedPlanetaryDayKey.set(value);
    this.pushQueryParams();
  }

  onYearPlanetChange(value: PlanetKey): void {
    this.selectedPlanetaryYearKey.set(value);
    this.pushQueryParams();
  }

  getSections(block: MeaningBlock | null): Array<{ key: string; value: MeaningSection }> {
    if (!block?.sections) return [];

    const sectionOrder = [
      'moment',
      'opening',
      'reflection',
      'dynamic',
      'numerology',
      'astrology',
      'symbolism',
      'light',
      'lightShadow',
      'shadow',
      'guidance',
      'summary',
    ];

    const entries = Object.entries(block.sections).map(([key, value]) => ({ key, value }));

    return entries.sort((a, b) => {
      const ai = sectionOrder.indexOf(a.key);
      const bi = sectionOrder.indexOf(b.key);

      const av = ai === -1 ? 999 : ai;
      const bv = bi === -1 ? 999 : bi;

      return av - bv;
    });
  }

  trackByKey(_: number, item: { key: string }): string {
    return item.key;
  }

  private pushQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        timeType: this.portalMode(),
        time: this.selectedTimePortalKey(),
        dayNumber: this.selectedDayNumberKey(),
        hourPlanet: this.selectedPlanetaryHourKey(),
        dayPlanet: this.selectedPlanetaryDayKey(),
        yearPlanet: this.selectedPlanetaryYearKey(),
      },
      queryParamsHandling: '',
      replaceUrl: true,
    });
  }

  private isPlanetKey(value: string | null): value is PlanetKey {
    return !!value && this.planetKeys.includes(value as PlanetKey);
  }

  private sortTimeKeys(a: string, b: string): number {
    const [ah, am] = a.split(':').map(Number);
    const [bh, bm] = b.split(':').map(Number);
    return ah * 60 + am - (bh * 60 + bm);
  }

  private sanitizeDb(db: MeaningMap): MeaningMap {
    const deepClean = (value: unknown): unknown => {
      if (typeof value === 'string') {
        return value.replace(/:contentReference\[oaicite:[^\]]+\]/g, '').trim();
      }

      if (Array.isArray(value)) {
        return value.map(deepClean);
      }

      if (value && typeof value === 'object') {
        return Object.fromEntries(
          Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, deepClean(v)])
        );
      }

      return value;
    };

    return deepClean(db) as MeaningMap;
  }
}