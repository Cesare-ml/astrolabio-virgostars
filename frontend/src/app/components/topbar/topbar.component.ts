import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, interval, of } from 'rxjs';
import { catchError, startWith, switchMap, takeUntil } from 'rxjs/operators';

import { UpdaterService, UpdateInfoResponse } from '../../services/updater.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatTooltipModule],
  templateUrl: './topbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TopbarComponent implements OnInit, OnDestroy {
  updateAvailable = false;
  updateLabel = '';
  updateLink = '/update';

  private destroy$ = new Subject<void>();

  constructor(
    private updater: UpdaterService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const refreshEveryMs = 24 * 60 * 60 * 1000;

    interval(refreshEveryMs)
      .pipe(
        startWith(0),
        takeUntil(this.destroy$),
        switchMap(() =>
          this.updater.getInfo().pipe(
            catchError(() => of<UpdateInfoResponse>({
              ok: false,
              device: { model: '', channel: 'stable', display: null },
              currentVersion: '—',
              feedUrl: '',
              updateAvailable: false,
              compatible: true,
              blockedReason: null,
              latest: null,
              error: 'network'
            }))
          )
        )
      )
      .subscribe((info) => {
        const available = !!info?.ok && !!info.updateAvailable && !!info.latest?.version;
        this.updateAvailable = available;

        if (available && info.latest) {
          const version = info.latest.version;
          const title = info.latest.title?.trim();
          this.updateLabel = title ? `${version} • ${title}` : version;
        } else {
          this.updateLabel = '';
        }

        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
