# Mappa del codice dell'Astrolabio

Ultima revisione: **11 agosto 2026**

Questo documento collega il codice sorgente di `astrolabio/` ai processi che girano realmente sul Raspberry Pi. Serve soprattutto a evitare un errore ricorrente: confondere un file presente nel repository con la copia effettivamente eseguita sul dispositivo.

## 1. I tre livelli da distinguere sempre

```text
Repository Git
    ↓ build / provisioning
Release applicativa versionata
    ↓ current symlink
Runtime applicativo

Repository Git
    ↓ installazione host separata
File / unit del sistema operativo
    ↓ systemd / sudo
Runtime privilegiato host
```

### Repository

Sorgenti sotto:

```text
astrolabio/backend/
astrolabio/frontend/
astrolabio/libretto/
```

### Release applicativa

Installata sotto:

```text
/opt/vs-astrolabio/releases/<versione>/
/opt/vs-astrolabio/current -> releases/<versione>
```

Contiene backend, UI, Node ARM64, browser headless, driver e file di startup necessari alla release.

### Host Raspberry Pi

File privilegiati o persistenti fuori dalla release:

```text
/usr/local/bin/
/usr/local/lib/astrolabio/
/etc/systemd/system/
/etc/sudoers.d/
/etc/astrolabio/
/var/lib/astrolabio/
```

L'OTA v1 sostituisce la release applicativa ma **non aggiorna automaticamente questo livello**. Vedere [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md).

---

## 2. Mappa top-level

```text
astrolabio/
├── README.md
├── backend/
│   ├── controllers/
│   ├── db/
│   ├── helpers/
│   ├── lib/
│   ├── models/
│   ├── routines/
│   ├── scripts/
│   ├── services/
│   ├── views/
│   ├── server.js
│   └── package.json
├── frontend/
│   └── src/app/
└── libretto/
```

Zone come `_old_*`, output in `exports/`, immagini generate e vecchi controller devono essere considerate legacy/artefatti finché non risultano collegate dal runtime corrente.

---

## 3. Backend HTTP

### Entry point

```text
astrolabio/backend/server.js
```

Responsabilità:

- carica `.env` da `astrolabio/.env`;
- avvia Express sulla porta `3000`;
- applica JSON body limit `50mb`;
- abilita CORS per gli origin localhost previsti;
- monta i controller;
- espone `/health`;
- gestisce il segnale diagnostico `boot-ok-version`;
- pulisce il file `boot-ok-version` su shutdown gestito.

Route montate:

```text
/configs
/astrolabio
/posizioni
/wifi
/time
/manual-update
```

`controllers/updater.controller.js` esiste nel repository ma **non è montato da `server.js`**: il percorso corrente usa `manual-updater.controller.js`. Non trattare controller presenti ma non montati come API attive.

### Health e boot-ok

`/health` restituisce readiness, versione, ambiente RPi/bundle e dettagli del boot.

In modalità Raspberry/bundle il backend usa:

```text
/opt/vs-astrolabio/shared/boot-ok-version
```

come segnale diagnostico. Il watchdog corrente conferma la release tramite health check HTTP, non tramite questo file.

---

## 4. Controller

### `controllers/configs.controller.js`

Gestisce:

- configurazioni generali;
- informazioni device;
- configurazione e-ink.

Dipende da:

```text
helpers/configs.helper.js
astrolabio-net
/proc/device-tree/model
/etc/astrolabio/network.conf
/sys/class/net/<iface>/address
```

Problemi correnti importanti:

- `POST /configs/eink/init` usa `config` non definita nel ramo in cui deve creare il default;
- `einkConfigPresent` contiene l'oggetto e-ink, non un booleano;
- la validazione e-ink non è completa: ad esempio `imgPaddingTopPx` non viene validato;
- gli identificatori display non sono uniformi.

### `controllers/astrolabio.controller.js`

È il ponte HTTP verso i calcoli del momento, sizigia e tema utente. Le modalità del loop di rendering non dipendono però esclusivamente da questa route: il processo `routines/astrolabio.js` legge direttamente le configurazioni persistenti.

### `controllers/posizioni.controller.js`

Fornisce ricerca località e coordinate usate dalla configurazione del dispositivo. La località influenza timezone, longitudine, latitudine e quindi i calcoli/render astrologici.

### `controllers/wifi.controller.js`

Espone la gestione rete. In produzione delega a helper privilegiati installati sull'host; in sviluppo può usare mock.

Operazioni amministrative:

- stato AP/client;
- scan;
- connect;
- forget client;
- password hotspot;
- factory reset.

### `controllers/time.controller.js`

Espone:

```text
GET  /time/now
GET  /time/status
POST /time/manual
POST /time/auto
POST /time/save-rtc
```

Provider:

- `system` se gli script host sono disponibili;
- `mock` in dev/Windows;
- **anche `mock` su Linux se manca uno degli script richiesti**.

Quest'ultimo comportamento può nascondere un provisioning incompleto: un device di produzione può sembrare rispondere alle API del tempo usando però un orologio in memoria del processo. Il campo `provider` deve quindi essere controllato in diagnostica.

Il controller normalizza gli input manuali a ISO UTC con precisione del secondo.

### `controllers/manual-updater.controller.js`

Gestisce il lato non privilegiato del protocollo di aggiornamento:

- info;
- upload;
- validazione;
- richiesta installazione;
- polling stato.

L'installazione reale è eseguita dal servizio privilegiato host `vs-updater.service`.

---

## 5. Persistence applicativa

### Helper

```text
astrolabio/backend/helpers/configs.helper.js
```

Directory persistente:

```text
~/.vs-astrolabio/
```

Mappa attuale:

```text
grafico     -> grafico.config.json
settaggi    -> settaggi.config.json
temaUtente  -> temaUtente.config.json
eink        -> e-ink.config.json
```

Default:

```text
astrolabio/backend/db/<file>.example
```

Comportamento importante:

- file mancante → copia del `.example`;
- `{}` → restituito come `null`;
- JSON non valido → `JSON.parse` genera eccezione;
- scrittura → `writeFileSync` direttamente sul file finale;
- tipo config non noto → `null`.

### Disallineamento con il registry dei grafici

Il registry dichiara:

```text
settaggi-custom-ore-planetarie
settaggi-custom-orologio-portali
settaggi-custom-ore-angeliche
```

ma queste chiavi non sono presenti in `CONFIG_MAP` e non risultano altri file sorgente con quei nomi. Di conseguenza `getCustomConfig()` nel loop restituisce oggi `null` per tali modalità.

Questo non impedisce necessariamente il render perché `portal-clock` possiede default interni e `angelic-clock` può operare con località generale; impedisce però di considerare funzionante il contratto di persistence custom dichiarato dal registry.

---

## 6. Loop di rendering

Entry point:

```text
astrolabio/backend/routines/astrolabio.js
```

Schema:

```mermaid
flowchart LR
    CFG[config JSON] --> LOOP[astrolabio.js]
    LOOP --> REG[registry.js]
    REG --> MOD[renderer module]
    MOD --> OUT[PNG/BMP]
    OUT -->|changed != false| SEND[sendToDisplay]
    SEND --> EINK[e-ink]
```

### Config lette a ogni iterazione

```text
eink
grafico
settaggi
temaUtente
```

### Registry

```text
routines/grafici/registry.js
```

Il registry è il punto corretto per registrare una nuova modalità, ma non è ancora un plugin system completo: le funzioni renderer sono importate e selezionate esplicitamente in `astrolabio.js`.

### Selettore renderer

Moduli correnti:

```text
astro-legacy
portal-clock
angelic-clock
```

Una modalità sconosciuta usa `orologio` come fallback.

### Confine degli errori reale

Le letture:

```js
getConfig('eink')
getConfig('grafico')
getConfig('settaggi')
```

avvengono **prima** del `try` che protegge renderer e invio display. Anche il calcolo dell'attesa usa `GRAFICO_CONFIG.interval_sec` fuori dal `try`.

Quindi:

- errore di renderer → registrato, loop prova il ciclo successivo;
- errore durante `sendToDisplay` → registrato, loop prova il ciclo successivo;
- JSON principale corrotto/mancante in modo non recuperabile → può terminare il processo;
- `grafico.interval_sec` invalido → può produrre comportamento non affidabile.

La documentazione precedente che descriveva genericamente ogni errore di ciclo come recuperabile era troppo ottimista.

---

## 7. Renderer specializzati

### `render-astro-legacy.js`

Consumer delle modalità astrologiche storiche:

- orologio;
- radix + transiti;
- transiti + sizigia;
- ore planetarie.

È la parte più accoppiata al rendering storico e va separata progressivamente in calculation → layout → rasterizzazione.

### `render-portal-clock.js`

Combina:

- ora locale;
- portali dell'ora;
- portali opzionali con secondi;
- portali della data;
- numerologia della data;
- Sole e Luna;
- fase lunare;
- ora planetaria;
- pianeta del giorno;
- pianeta/ciclo dell'anno;
- quadrante delle ore planetarie.

Località e timezone derivano in ordine da custom config, configurazione generale e fallback `Europe/Rome`. Longitudine e latitudine mancanti producono errore esplicito.

Default significativi:

```text
hourFormat: 24
persistence: last
includeSeconds: false
datePortalsEnabled: true
```

### `render-angelic-clock.js`

Usa lo stesso adapter astrologico del portal clock e costruisce almeno:

- `planetaryClock`;
- angelo del giorno ricavato dalla longitudine del Sole;
- arcangelo dell'ora ricavato dal pianeta dell'ora planetaria.

Anche qui timezone/coordinate derivano dalla località generale quando non c'è custom config.

---

## 8. Rendering browser/headless

Componenti:

```text
routines/render/browser-image-renderer.js
routines/render/render-utils.js
routines/render/templates/
```

Template specializzati osservati:

```text
portal-clock-minimal.html
angelic-clock-minimal.html
```

La release incorpora un browser Playwright. La build corrente è legata alla cache/versione presente sulla macchina di build; questo è un punto di riproducibilità da risolvere.

Gli output in `exports/` sono artefatti runtime/sviluppo, non dati sorgente.

---

## 9. Driver e-ink

Sorgenti:

```text
backend/scripts/e-ink-updater/
├── 6p-7_8p/
└── 13.3p/
```

Percorsi runtime nel loop:

- `6p` → binario `epd6`;
- `7.8p` → binario `epd7_8`;
- `13.3p` → `python .../13.3p/invia-immagine.py`.

La validazione HTTP usa però `13p3`, mentre altri punti usano `13.3p`; la build usa `7_8p` dove il runtime usa `7.8p`. Non aggiungere ulteriori alias: serve un enum canonico condiviso.

`sendToDisplay()` utilizza attualmente comandi shell costruiti come stringa. Le configurazioni e i path devono quindi rimanere strettamente controllati; una futura revisione dovrebbe preferire `execFile`/argomenti separati.

---

## 10. Script host

### Core Astrolabio

```text
backend/scripts/astrolabio/
```

Contiene installer/generatori per:

- device init;
- backend systemd;
- UI systemd;
- loop systemd;
- clear display.

### Button e safe shutdown

```text
backend/scripts/button/
```

Contiene:

- `device-button.sh`;
- servizio pulsante;
- `astrolabio-safe-shutdown.sh`;
- `vs-loop-prestart`;
- segnale LED ready.

Questa area partecipa al lifecycle fisico del dispositivo, non soltanto alla UI.

### Wi-Fi

```text
backend/scripts/wifi/
```

Componenti principali osservati:

- `astrolabio-net.sh`;
- `ap-up.sh`;
- `sta-up.sh`;
- `rollback-ap.sh`;
- `forget-client.sh`;
- `factory-reset.sh`;
- bootstrap;
- configurazioni/stato rete;
- servizio hotspot.

La rete è gestita tramite NetworkManager e stato persistente host.

### RTC

```text
backend/scripts/rtc/
```

Sorgenti:

- `astrolabio-time-status.sh`;
- `astrolabio-set-time.sh`;
- `astrolabio-set-time-auto.sh`;
- `astrolabio-save-system-to-rtc.sh`;
- `astrolabio-sync-system-to-rtc.sh`;
- generator del relativo servizio systemd.

Le copie usate dal backend sono installate sotto `/usr/local/bin`. Modificare la sorgente Git non aggiorna automaticamente i device già installati.

### Updater

```text
backend/scripts/updater/
```

Contiene:

- `vs-updater.sh`;
- wrapper `vs-updater`;
- generator `vs-updater.service.sh`;
- `vs-bootguard.sh`;
- `vs-watchdog.sh`;
- generator watchdog.

Questi file formano la trusted base del meccanismo di release e devono cambiare soltanto con una strategia esplicita di host migration.

---

## 11. Frontend Angular

Entry routing:

```text
frontend/src/app/app.routes.ts
```

Mappa funzionale minima:

| Route | Componente / area | Backend |
|---|---|---|
| `/` | dashboard | configs/astrolabio |
| `/wifi` | Wi-Fi | `/wifi` |
| `/manual-update`, `/update` | updater | `/manual-update` |
| `/rtc`, `/time` | time UI | `/time` |
| `/portali` | significati portali | dati frontend/query string |
| `/device-config` | device/e-ink | `/configs` |

La wildcard torna alla dashboard.

### Time UI

`astrolabio-time.service.ts`:

1. esegue `GET /time/now` una volta;
2. confronta `serverUnixMs` con `Date.now()`;
3. conserva quell'offset;
4. fa avanzare l'orologio localmente ogni secondo.

Soglie UI:

```text
< 5 s   = synced
< 60 s  = drift
>= 60 s = error
```

Questo è un controllo di coerenza utente, non una misura metrologica. Il campione include latenza HTTP e, sul provider di sistema corrente, il timestamp restituito è quantizzato al secondo.

Il componente usa attualmente `Europe/Rome` come timezone di visualizzazione del confronto. Non confondere questa scelta UI con la timezone della località astrologica configurata.

---

## 12. Libretto

```text
astrolabio/libretto/
```

Contiene HTML, CSS, immagini e JSON di impaginazione/materiale utente.

Regola di manutenzione:

- il libretto spiega il prodotto;
- `docs/astrolabio/` spiega il sistema;
- il codice è la verifica finale del comportamento reale.

Quando una funzione cambia, aggiornare il libretto soltanto dopo aver verificato che sia effettivamente disponibile sui device distribuiti.

---

## 13. Aree legacy o ambigue da non prendere come fonte di verità

Esempi osservati:

- `controllers/_old_wifi.controller.js`;
- `controllers/updater.controller.js` non montato dal server corrente;
- `routines/_old_astrolabio.js`;
- configurazione PM2 `ecosystem.config.js` rispetto al runtime systemd documentato;
- output `exports/` versionati;
- vecchi file/asset operativi;
- script `.service.sh` che sono installer/generatori, non necessariamente unit file puri.

Prima di cancellare materiale storico verificare riferimenti da build, installer e release già distribuite.

---

## 14. Come aggiungere una nuova modalità grafica

Percorso minimo corretto:

1. definire il contratto dati della modalità;
2. aggiungere il renderer in `routines/grafici/modules/`;
3. registrare la modalità in `registry.js`;
4. aggiungere la selezione del renderer in `getRenderer()` oppure refactorizzare verso un registry realmente eseguibile;
5. definire default e configurazione persistente reale;
6. aggiungere eventuale UI;
7. implementare `changed` per evitare refresh inutili;
8. testare senza RPi;
9. testare sul formato e-ink target;
10. includere asset/template nella release;
11. verificare rollback.

Non dichiarare `customConfig` nel registry senza aggiungere la relativa persistence al helper/schema.

---

## 15. Come aggiungere una modifica host

Una modifica a uno di questi ambiti:

```text
/usr/local/bin
/usr/local/lib
systemd
sudoers
rete
RTC
boot/shutdown
```

non deve essere trattata come una normale modifica backend.

Finché l'updater v2 non esiste:

- documentare la differenza tra sorgente e copia installata;
- inventariare i device coinvolti;
- predisporre bootstrap controllato;
- non presumere che un bundle applicativo aggiorni l'host.

Target architetturale:

```text
applicationVersion
hostSchemaVersion
signed host migrations
```

Vedere [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md).

---

## 16. File da leggere per primi in caso di bug

### UI/API

```text
backend/server.js
backend/controllers/<area>.controller.js
frontend/src/app/app.routes.ts
frontend/src/app/services/
```

### Configurazione

```text
backend/helpers/configs.helper.js
backend/db/*.example
```

### Display/render

```text
backend/routines/astrolabio.js
backend/routines/grafici/registry.js
backend/routines/grafici/modules/
backend/routines/render/
backend/scripts/e-ink-updater/
```

### Boot/device

```text
backend/scripts/astrolabio/
backend/scripts/button/
```

### Wi-Fi

```text
backend/controllers/wifi.controller.js
backend/scripts/wifi/
```

### RTC

```text
backend/controllers/time.controller.js
backend/scripts/rtc/
TIME_RTC_AND_HOST_UPDATES.md
```

### Update/recovery

```text
backend/controllers/manual-updater.controller.js
backend/scripts/updater/
backend/scripts/crea-bundle-rpi.sh
UPDATES_AND_RECOVERY.md
```
