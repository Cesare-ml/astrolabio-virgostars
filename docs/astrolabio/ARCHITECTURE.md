# Architettura dell'Astrolabio

Ultima revisione: **11 agosto 2026**

## Obiettivo del sottosistema

L'Astrolabio è un appliance locale: combina UI web, backend, calcolo astrologico, rendering, display e-ink, rete, RTC e un meccanismo di aggiornamento/recovery.

Il requisito architetturale fondamentale è che il dispositivo rimanga utilizzabile e recuperabile anche:

- senza Internet;
- dopo un reboot;
- durante l'evoluzione delle release;
- con configurazioni persistenti esistenti;
- quando una release nuova non supera i controlli di salute.

Per la mappa file-per-file vedere [CODE_MAP.md](CODE_MAP.md). Per il comportamento nel tempo vedere [DEVICE_LIFECYCLE.md](DEVICE_LIFECYCLE.md).

---

## 1. I quattro layer del device

```mermaid
flowchart TB
    HW[Hardware: Raspberry Pi, RTC, e-ink, button/LED]
    HOST[Host: Raspberry Pi OS, NetworkManager, systemd, sudoers, /usr/local]
    APP[Application release: /opt/vs-astrolabio/releases/version]
    STATE[Persistent state: home vs, /etc/astrolabio, /var/lib/astrolabio, shared]

    HW --> HOST
    HOST --> APP
    HOST --> STATE
    APP --> STATE
```

### Hardware

- Raspberry Pi, oggi in particolare Pi 5 per l'RTC integrato;
- pannello e-ink e controller;
- batteria RTC sul connettore BAT;
- eventuale button/LED;
- alimentazione.

### Host

Responsabilità non contenute soltanto nella release:

```text
NetworkManager
systemd
/usr/local/bin helpers
/etc/systemd/system units
/etc/sudoers.d rules
/etc/astrolabio
/var/lib/astrolabio
```

### Application release

Backend, UI, renderer, Node, browser e asset versionati sotto:

```text
/opt/vs-astrolabio/releases/<versione>
```

con:

```text
/opt/vs-astrolabio/current
```

come symlink alla release attiva.

### Persistent state

Configurazioni utente/device e stato di recovery non devono essere persi dallo switch della release.

---

## 2. Topologia runtime

```mermaid
flowchart LR
    PHONE[Telefono / PC] --> CADDY[Caddy :80]
    CADDY --> UI[Angular static UI]
    CADDY -->|handle_path /api/*| API[Express :3000]

    API --> CFG[~/.vs-astrolabio]
    API --> POS[db-posizioni]
    API --> NET[astrolabio-net / NetworkManager]
    API --> TIME[time helpers / RTC / NTP]
    API --> REQUEST[update request]

    PRE[vs-loop-prestart] --> LOOP[vs-loop]
    LOOP --> CFG
    LOOP --> REG[GRAPH_REGISTRY]
    REG --> RENDER[astro / portal / angelic renderer]
    RENDER --> BROWSER[Playwright/headless]
    BROWSER --> IMG[PNG/BMP]
    IMG --> DRIVER[e-ink driver]

    REQUEST --> UPD[vs-updater root]
    UPD --> REL[releases]
    REL --> CURRENT[current]
    CURRENT --> API
    CURRENT --> UI
    CURRENT --> LOOP
```

Il backend HTTP e il loop sono separati intenzionalmente. Un rendering lento non deve bloccare la UI amministrativa.

---

## 3. Frontend Angular

Percorso:

```text
astrolabio/frontend/
```

Route attive:

| Route | Funzione |
|---|---|
| `/` | dashboard |
| `/wifi` | gestione rete |
| `/manual-update` | aggiornamento manuale |
| `/update` | alias update |
| `/rtc` | gestione tempo/RTC |
| `/time` | alias time |
| `/portali` | significati dei portali |
| `/device-config` | configurazione device/e-ink |

La wildcard reindirizza alla dashboard.

La build di produzione viene servita da Caddy come SPA statica.

### Responsabilità frontend

Il frontend:

- presenta stato e configurazioni;
- non deve accedere direttamente a filesystem/systemd;
- non deve possedere segreti amministrativi incorporati nel bundle;
- deve distinguere dato utente, stato device e stato diagnostico;
- deve degradare in modo comprensibile quando un helper host manca.

---

## 4. Caddy

Caddy ascolta sulla porta `80` e svolge:

1. static file serving Angular;
2. reverse proxy `/api/*` verso `127.0.0.1:3000` rimuovendo il prefisso;
3. supporto agli endpoint di captive portal detection per sistemi mobili/desktop.

Il Caddyfile viene generato/incluso dal percorso di build della release.

### Confine di sicurezza

Caddy non aggiunge oggi un layer di autenticazione applicativa alle API. La raggiungibilità locale non equivale ad autorizzazione.

---

## 5. Backend Express

Entry point:

```text
astrolabio/backend/server.js
```

Caratteristiche correnti:

- porta `3000` hardcoded;
- JSON body fino a `50mb`;
- CORS limitato a localhost configurati;
- route locali amministrative;
- `/health`;
- `boot-ok-version` in runtime RPi/bundle;
- cleanup su SIGINT/SIGTERM gestiti.

Controller montati:

```text
configs.controller
astrolabio.controller
posizioni.controller
wifi.controller
time.controller
manual-updater.controller
```

`updater.controller.js` esiste come codice storico/non montato e non va confuso con l'API attiva.

---

## 6. Configurazione applicativa

Helper:

```text
backend/helpers/configs.helper.js
```

Persistenza:

```text
~/.vs-astrolabio/
```

Tipi mappati:

```text
settaggi
grafico
temaUtente
eink
```

Le configurazioni non sono oggi versionate tramite schema e vengono scritte direttamente sul file finale.

### Effetto sull'architettura

La config è un elemento critico del runtime, non un semplice preference store: il loop legge i config principali fuori dal `try` di rendering. Corruzione del JSON può quindi fermare il servizio.

Target: persistence atomica + schemaVersion + migration + last-known-good.

---

## 7. Registry e rendering

Loop:

```text
backend/routines/astrolabio.js
```

Registry:

```text
backend/routines/grafici/registry.js
```

Moduli renderer:

```text
astro-legacy
portal-clock
angelic-clock
```

Modalità registrate:

```text
orologio
radix+transiti
transiti+sizigia
ore-planetarie
orologio-portali
ore-angeliche
```

Una modalità sconosciuta usa `orologio`.

### Registry non completamente data-driven

Il registry indica la stringa `module`, ma `astrolabio.js` contiene ancora uno switch esplicito che associa quella stringa alla funzione importata. L'aggiunta di un modulo nuovo richiede quindi anche una modifica al selettore.

### Custom config incomplete

Le stringhe custom dichiarate dal registry non sono presenti nel `CONFIG_MAP` della persistence. Il contratto di configurazione per modalità non è quindi completato end-to-end.

---

## 8. Rendering headless

Portal Clock e Angelic Clock usano template HTML dedicati e browser headless.

Componenti:

```text
routines/render/browser-image-renderer.js
routines/render/render-utils.js
routines/render/templates/
```

La release include un Firefox Playwright.

Il browser headless è una dipendenza di runtime reale e deve essere trattato come artifact versionato, non come dettaglio della macchina di build.

---

## 9. Display e-ink

Driver sorgente:

```text
backend/scripts/e-ink-updater/
├── 6p-7_8p/
└── 13.3p/
```

Runtime:

- 6p → `epd6`;
- 7,8p → `epd7_8`;
- 13,3p → script Python.

Il supporto hardware non è uniforme e il naming varia tra config, controller, build e runtime.

Target: un solo `displayModelId` canonico e capability matrix esplicita.

---

## 10. Tempo

Il tempo attraversa tre layer:

```mermaid
flowchart LR
    RTC[RTC hardware] --> SYS[System clock]
    NTP[NTP] --> SYS
    MAN[Manual UI] --> SYS
    SYS --> API[Time API]
    SYS --> CALC[Astrology/render]
    SYS --> RTC
```

Helper host usati dal backend:

```text
astrolabio-time-status
astrolabio-set-time
astrolabio-set-time-auto
astrolabio-save-system-to-rtc
```

Un servizio separato può sincronizzare system → RTC dopo NTP.

### Problema di architettura

Gli helper sono installati sul livello host. Una loro correzione nel repository non viene automaticamente distribuita dall'OTA applicativo v1.

### Provider

`time.controller.js` può cadere su `mock` se gli helper mancano. In produzione questo dovrebbe diventare errore di provisioning/health.

### Precisione

Il percorso corrente espone sostanzialmente secondi interi. La diagnosi sub-secondo richiede strumenti differenti. Vedere [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md).

---

## 11. Rete

La rete è un servizio host basato su NetworkManager.

Sorgenti:

```text
backend/scripts/wifi/
```

Stato/config:

```text
/etc/astrolabio/network.conf
/var/lib/astrolabio/network-state.env
/var/lib/astrolabio/client-password
```

Il comando `astrolabio-net` è l'interfaccia privilegiata usata dal backend.

La capacità di tornare in AP è parte della strategia di recovery e deve rimanere funzionante anche se una connessione client fallisce.

---

## 12. Identità device e clone-safe

`device-init.sh` deriva un identificatore dalla MAC configurata.

Se rileva una MAC differente rispetto allo stato persistente, interpreta il caso come clone e può:

- eliminare connessione client;
- rimuovere password;
- rimuovere config e-ink;
- ripristinare AP;
- rigenerare/allineare identità.

Questa logica protegge dall'uso accidentale di identità/config sensibili clonate.

Il disaster recovery deve però tenere conto che uno stesso backup non è interamente portabile tra hardware diversi.

---

## 13. Button, prestart e safe shutdown

Sorgenti:

```text
backend/scripts/button/
```

Quest'area contiene:

- gestione pulsante fisico;
- safe shutdown;
- `vs-loop-prestart`;
- segnale LED ready.

Il lifecycle fisico è quindi distribuito tra più servizi. Il runbook non deve limitarsi a backend/UI/loop.

---

## 14. Systemd

Servizi principali documentati:

| Servizio | Privilegio tipico | Responsabilità |
|---|---|---|
| `astrolabio-device-init.service` | sistema | init/clone-safe |
| `vs-backend.service` | `vs` | API |
| `vs-ui.service` | root/Caddy | UI/reverse proxy |
| `vs-loop-prestart.service` | sistema | preparazione display |
| `vs-loop.service` | `vs` + sudo driver | render/e-ink |
| `vs-updater.service` | privilegiato | installazione release |
| `vs-bootguard.service` | privilegiato | coerenza al boot |
| `vs-watchdog.service` | privilegiato | conferma/rollback pending |

Sono presenti altri service generator per pulsante, LED, hotspot e RTC.

Molti file `.service.sh` sono installer che generano unit tramite `sudo tee`, non unit file puri. Questa forma rende più difficile versionare e migrare l'host.

---

## 15. Filesystem del dispositivo

```text
/opt/vs-astrolabio/
├── current -> releases/<versione>
├── releases/
│   └── <versione>/
│       ├── bundle/
│       ├── ui/
│       ├── node-arm64/
│       ├── start.sh
│       ├── start-server.sh
│       └── Caddyfile
├── staging/
├── uploads/
├── manual-update/
├── shared/
│   ├── update-request.json
│   ├── update-status.json
│   ├── update.lock
│   ├── install-session.json
│   ├── uploaded-packages.json
│   ├── last-install-upload.json
│   ├── last_good_version
│   ├── pending_update
│   └── boot-ok-version
└── logs/
```

Altri stati importanti:

```text
/home/vs/.vs-astrolabio
/etc/astrolabio
/var/lib/astrolabio
```

---

## 16. Update architecture

```mermaid
flowchart LR
    PKG[update package] --> VALID[manifest/model/version/SHA]
    VALID --> STAGE[staging]
    STAGE --> REL[releases/version]
    REL --> SWITCH[atomic current switch]
    SWITCH --> HC[backend + UI health]
    HC -->|fail| RB1[immediate rollback]
    HC -->|ok| REBOOT[reboot]
    REBOOT --> WD[watchdog]
    WD -->|stable| GOOD[last_good]
    WD -->|fail| RB2[rollback]
```

Il protocollo protegge bene la release applicativa.

### Limite host

Il trusted updater effettivamente eseguito è una copia installata sul sistema. Il payload applicativo non aggiorna automaticamente:

```text
/usr/local/bin
/usr/local/lib
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Target:

```text
applicationVersion
hostSchemaVersion
signed host migrations
```

---

## 17. Confini di responsabilità

### Angular

Può richiedere operazioni; non accede direttamente a root/filesystem/systemd.

### Express

Valida e orchestra; non dovrebbe incorporare policy di shell arbitrarie.

### Helper host

Eseguono l'operazione privilegiata minima autorizzata.

### Rendering loop

Produce il quadrante e pilota il driver; non deve assumere Internet disponibile.

### Updater

Sostituisce release in modo atomico e mantiene recovery; non deve diventare un executor root non autenticato.

### Persistent state

Resta esterno alle release e richiede proprie migrazioni/backups.

---

## 18. Architettura target

### Device health unico

Un futuro health dovrebbe distinguere:

```text
application
host
network
time
display
storage
update
```

### Renderer contract

```text
calculation snapshot
  ↓
typed view model
  ↓
renderer
  ↓
artifact
  ↓
display driver
```

### Config contract

```text
schemaVersion
validation
migration
atomic write
last-known-good
```

### Host contract

```text
hostSchemaVersion
signed migrations
migration journal
self-test
recovery
```

### Security contract

```text
local pairing/auth
signed release
least-privilege sudo
secret-free artifacts
no direct Internet exposure
```

Questi quattro contratti sono la base per far evolvere i quadranti e le future integrazioni Virgo Stars senza rendere i device sul campo fragili da mantenere.
