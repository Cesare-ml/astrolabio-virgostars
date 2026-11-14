import { Routes } from '@angular/router';

import { PaginaDashboardComponent } from './components/pagina-dashboard/pagina-dashboard.component';
import { WifiComponent } from './components/wifi/wifi.component';
import { UpdateComponent } from './components/update/update.component';
import { ManualUpdateComponent } from './components/manual-update/manual-update.component';
import { AstrolabioTimeComponent } from './components/astrolabio-time/astrolabio-time.component';
import { DeviceConfigComponent } from './components/device-config/device-config.component';
import { PortaliPageComponent } from './components/portal-meanings-page/portal-meanings-page.component';

export const routes: Routes = [
  { path: '', component: PaginaDashboardComponent },
  { path: 'wifi', component: WifiComponent },

  // Percorso normale per l'utente: check feed, download dal device, installazione.
  { path: 'update', component: UpdateComponent },

  // Fallback/supporto/legacy: caricamento manuale di un pacchetto locale.
  { path: 'manual-update', component: ManualUpdateComponent },

  { path: 'rtc', component: AstrolabioTimeComponent },
  { path: 'time', component: AstrolabioTimeComponent },
  { path: 'portali', component: PortaliPageComponent },
  { path: 'device-config', component: DeviceConfigComponent },
  { path: '**', redirectTo: '' }
];
