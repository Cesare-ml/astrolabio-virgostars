# Configurazione dell'Astrolabio

Ultima revisione: **11 agosto 2026**

## Principio generale

Le configurazioni modificabili dall'utente devono sopravvivere allo switch della release e sono conservate fuori da `/opt/vs-astrolabio/current`.

Il helper corrente usa:

```text
~/.vs-astrolabio/
```

Sul device standard eseguito come utente `vs`:

```text
/home/vs/.vs-astrolabio/
```

Fonte:

```text
astrolabio/backend/helpers/configs.helper.js
```

## File applicativi persistenti

`CONFIG_MAP` contiene oggi soltanto:

| Tipo logico | File persistente | Default versionato |
|---|---|---|
| `settaggi` | `settaggi.config.json` | `db/settaggi.config.json.example` |
| `grafico` | `grafico.config.json` | `db/grafico.config.json.example` |
| `temaUtente` | `temaUtente.config.json` | `db/temaUtente.config.json.example` |
| `eink` | `e-ink.config.json` | `db/e-ink.config.json.example` |

Quando un file non esiste, il helper copia il corrispondente `.example`.

Un oggetto JSON vuoto `{}` viene interpretato come configurazione assente e restituito come `null`.

## Semantica e failure mode del helper

### Lettura

```text
resolve path
  ↓
inizializza da .example se manca
  ↓
readFileSync
  ↓
JSON.parse
```

Se il JSON è troncato o non valido, `JSON.parse` genera un'eccezione.

Nel loop di rendering le letture di `eink`, `grafico` e `settaggi` avvengono prima del `try` principale, quindi una configurazione corrotta può terminare `vs-loop` invece di limitarsi a far fallire una singola iterazione.

### Scrittura

`updateConfig()` usa attualmente:

```text
fs.writeFileSync(fileFinale, JSON.stringify(...))
```

Non esiste:

- file temporaneo;
- rename atomico;
- copia precedente;
- `fsync` esplicito;
- schema version;
- validazione centralizzata.

Questo rende la persistence vulnerabile a perdita di alimentazione nel momento sbagliato.

### Target consigliato

```text
validate
  ↓
serialize
  ↓
write <file>.tmp
  ↓
fsync quando richiesto
  ↓
rename atomico
  ↓
conserva last-known-good opzionale
```

Ogni config dovrebbe avere una `schemaVersion` e migrazioni idempotenti.

---

## Configurazione generale

Il backend espone due superfici sovrapposte:

```text
GET/POST /configs
POST     /astrolabio/config
```

Entrambe possono aggiornare `settaggi`, `grafico` e `temaUtente`.

`POST /configs` non applica una validazione strutturale completa prima di scrivere.

Quando si aggiunge una nuova proprietà, coordinare sempre:

1. `.example`;
2. schema/versione config;
3. backend validation;
4. modelli/interfacce frontend;
5. UI;
6. calculation/render consumer;
7. migrazione dei device esistenti;
8. rollback/fallback per release vecchie.

---

## Località e timezone

La località usata dai renderer recenti viene letta normalmente da:

```text
settaggi.modalita_adesso_posizione.citta
```

Campi rilevanti:

```text
tz
lng
lat
```

Portal Clock e Angelic Clock applicano questa precedenza:

```text
custom config
  ↓
località generale
  ↓
Europe/Rome solo per timezone
```

Longitudine e latitudine non hanno un fallback geografico sicuro: se mancano, i renderer generano errore.

### Regola

Timezone, longitudine e latitudine sono un unico contesto geografico. Non cambiare solo una delle tre senza capire se la combinazione rimane coerente.

---

## Configurazioni custom dei quadranti

Il registry dichiara:

```text
settaggi-custom-ore-planetarie
settaggi-custom-orologio-portali
settaggi-custom-ore-angeliche
```

ma il `CONFIG_MAP` del helper non contiene queste chiavi.

`routines/astrolabio.js` chiama:

```text
getConfigSafe(entry.customConfig, null)
```

Per un tipo non mappato `getConfig()` restituisce `null`, quindi oggi il loop non carica realmente una custom config persistente per queste tre modalità.

### Conseguenza

- `portal-clock` funziona grazie ai default interni e alla località generale;
- `angelic-clock` usa la località generale;
- la presenza della stringa `customConfig` nel registry **non significa** che esista già una persistence configurabile dall'utente.

### Target

Scegliere una delle due architetture:

1. estendere `CONFIG_MAP` con file/schema dedicati;
2. introdurre un unico `modes.config.json` versionato con namespace per modalità.

La seconda soluzione riduce la proliferazione dei file e rende più semplice la migrazione.

---

## Configurazione grafico

Campi consumati direttamente dal loop includono almeno:

```text
modalita
interval_sec
```

### `modalita`

Viene risolta nel `GRAPH_REGISTRY`. Se non esiste, il runtime usa `orologio` come fallback.

### `interval_sec`

Viene moltiplicato direttamente per `1000` senza normalizzazione visibile nel loop.

Target:

```text
number finito
minimo > 0
massimo ragionevole
fallback definito
```

Per renderer che conoscono il prossimo evento utile sarebbe preferibile supportare un `nextRefreshAt` o un intervallo calcolato semanticamente.

---

## Tema utente

`temaUtente.config.json` è opzionale. Quando viene scritto `{}`, il helper lo restituisce come `null`.

Il tema può contenere dati astrologici personali. Trattarlo come dato privato:

- non stamparlo integralmente nei log;
- non inserirlo in issue/chat senza necessità;
- cifrare backup trasferiti fuori dal dispositivo;
- non includerlo negli artifact di release.

La futura integrazione con Virgo Stars cloud deve definire consenso, ownership e sincronizzazione esplicita; non assumere che il tema locale debba essere automaticamente caricato online.

---

## Configurazione e-ink

Il controller definisce attualmente:

| Campo | Tipo atteso | Significato |
|---|---|---|
| `display` | stringa | modello pannello |
| `b/n` | booleano | modalità bianco/nero |
| `VCOM_display` | numero | VCOM, validato tra `-5` e `0` |
| `imgPaddingLeftPx` | numero | spostamento orizzontale |
| `imgPaddingTopPx` | numero | spostamento verticale |
| `imgScale` | numero | scala |
| `imgRotateDeg` | numero | rotazione |

Endpoint:

```text
GET  /configs/eink
POST /configs/eink/init
POST /configs/eink
```

### Bug di inizializzazione

Nel ramo in cui la config è assente il controller crea:

```js
let einkConfig = { ...DEFAULT_EINK_CONFIG }
```

ma chiama:

```js
updateConfig('eink', config)
```

con `config` non definita.

`POST /configs/eink/init` può quindi fallire proprio nel caso di primo avvio per cui esiste.

### Default attuale nel controller

```text
display: null
b/n: true
VCOM_display: null
imgPaddingLeftPx: 118
imgPaddingTopPx: 0
imgScale: 1
imgRotateDeg: -90
```

Il default contiene `display` e `VCOM_display` null, quindi anche dopo la correzione del bug non rappresenta una configurazione hardware immediatamente valida per l'invio al pannello: richiede inizializzazione/calibrazione esplicita.

### Validazione incompleta

Il validatore controlla:

- `display`;
- `b/n`;
- `VCOM_display`;
- `imgPaddingLeftPx`;
- `imgScale`;
- `imgRotateDeg`.

Non valida attualmente `imgPaddingTopPx` e non impone limiti pratici a padding, scala e rotazione.

Target: schema unico con range coerenti e test per valori estremi.

### Naming display incoerente

Forme osservate:

```text
controller: 6p, 7.8p, 13p3
runtime:    6p, 7.8p, 13.3p
build:      6p, 7_8p
```

Serve un enum canonico condiviso da:

```text
config
frontend
backend
build
manifest
updater
driver
```

con alias legacy convertiti soltanto ai confini.

---

## Informazioni dispositivo

`GET /configs/device-info` raccoglie:

- device ID tramite `sudo astrolabio-net show-device-id`;
- modello hardware da `/proc/device-tree/model`;
- MAC dell'interfaccia definita in `/etc/astrolabio/network.conf` o `wlan0` di fallback;
- configurazione e-ink.

Il campo:

```text
einkConfigPresent
```

contiene oggi l'oggetto `eink`, non un booleano.

Target API:

```json
{
  "einkConfigPresent": true,
  "einkConfig": {}
}
```

oppure rinominare semplicemente il campo corrente.

MAC e device ID vanno trattati come identificatori operativi: non pubblicarli senza motivo.

---

## Identità clone-safe

Lo script device-init usa la MAC per rilevare una clonazione dell'immagine.

Se lo stato persistente appartiene a un'altra MAC può:

- eliminare la connessione client;
- eliminare password persistite;
- rimuovere configurazione e-ink;
- ripristinare AP;
- rigenerare/allineare device ID.

Questa distruttività è intenzionale: un clone deve diventare un nuovo device.

Quando si esegue disaster recovery, non copiare ciecamente tutto `/var/lib/astrolabio` da hardware diverso senza verificare questa logica.

---

## Configurazione rete host

File principali:

```text
/etc/astrolabio/network.conf
/var/lib/astrolabio/network-state.env
/var/lib/astrolabio/client-password
```

La gestione è delegata a `astrolabio-net` e script sotto:

```text
astrolabio/backend/scripts/wifi/
```

Operazioni:

- status;
- hotspot credentials;
- scan;
- connect;
- forget client;
- set hotspot password;
- factory reset rete.

Questi file **non vivono nella release applicativa** e il loro lifecycle appartiene all'host.

In sviluppo/Windows il controller può usare mock.

---

## Ora e RTC

Il backend `time.controller.js` cerca:

```text
/usr/local/bin/astrolabio-time-status
/usr/local/bin/astrolabio-set-time
/usr/local/bin/astrolabio-set-time-auto
/usr/local/bin/astrolabio-save-system-to-rtc
```

Altri script host includono la sincronizzazione system → RTC dopo NTP.

### Provider

Il controller sceglie:

```text
mock  -> ASTROLABIO_IS_DEV, Windows, oppure helper host mancanti
system -> tutti gli helper richiesti presenti
```

Il fallback a mock quando manca uno script è comodo in sviluppo, ma sul device reale può mascherare un provisioning rotto.

Diagnostica obbligatoria:

```text
GET /time/status
provider === system
```

### Precisione

Il percorso corrente normalizza valori a secondi e lo script di status costruisce `system_unix_ms` partendo dai secondi Unix. Non usare questi campi per misure sub-secondo.

Vedere [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md).

---

## Variabili di ambiente rilevanti

| Variabile | Uso |
|---|---|
| `RPI_MODE=true` | abilita comportamento Raspberry e invio fisico display |
| `IS_BUNDLE_PROD=true` | indica esecuzione da bundle/release installata |
| `ASTROLABIO_IS_DEV=true` | forza provider mock per aree compatibili |
| `BUNDLE_DIR` | path alternativo usato dall'updater/version detection |
| `WAYLAND_DISPLAY` | display Wayland del processo grafico |
| `XDG_RUNTIME_DIR` | runtime directory sessione grafica |
| `LIBGL_ALWAYS_SOFTWARE=1` | forza rendering software in configurazioni compatibili |

`server.js` carica `.env` da:

```text
astrolabio/.env
```

perché risolve `../.env` rispetto a `backend/`.

Non versionare valori operativi/secret in `.env`.

La porta backend `3000` è hardcoded nel codice corrente; una eventuale `ASTROLABIO_PORT` non viene applicata.

---

## Configurazione frontend

L'Angular workspace usa environment files e costruisce la base API tramite `environment.apiAstrolabioUrl`.

In produzione il modello desiderato è same-origin:

```text
/api
```

con Caddy che inoltra al backend locale.

Nessun token segreto deve essere inserito negli environment Angular: viene incorporato nel JavaScript consegnato al browser.

Il proxy di sviluppo versionato punta attualmente a `localhost:8000`, mentre il backend usa `3000`. Vedere [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

---

## Time UI e timezone di confronto

Il componente orario usa attualmente:

```text
timeZone = Europe/Rome
locale = it-IT
```

per la visualizzazione del clock/browser comparison.

Questa timezone UI non va confusa con la timezone della località astrologica impostata nei `settaggi`.

Il servizio time:

1. campiona `/time/now` una volta;
2. calcola `serverUnixMs - Date.now()`;
3. fa avanzare l'orologio localmente.

Il delta è quindi un controllo grossolano di coerenza, non un monitor continuo di NTP o RTC.

---

## Backup minimo

Prima di un intervento:

```bash
sudo tar -czf /tmp/vs-astrolabio-config-backup.tar.gz \
  /home/vs/.vs-astrolabio \
  /etc/astrolabio \
  /var/lib/astrolabio
```

Per modifiche updater/host includere anche lo stato condiviso necessario:

```text
/opt/vs-astrolabio/shared
```

Il backup può contenere:

- credenziali Wi-Fi;
- tema personale;
- coordinate/località;
- identificativi device;
- calibrazione display.

Va cifrato, trasferito in modo sicuro e conservato per il tempo minimo necessario.

---

## Target architetturale della configurazione

```text
Typed config schemas
        ↓
SchemaVersion
        ↓
Migration runner
        ↓
Atomic persistence
        ↓
Last-known-good / recovery
        ↓
Application release compatibility
```

Per la parte host aggiungere separatamente:

```text
hostSchemaVersion
signed host migrations
```

Non usare la stessa nozione di schema per confondere configurazioni utente e provisioning root.

## Checklist quando si aggiunge una config

- [ ] nome canonico definito;
- [ ] schema e versione;
- [ ] default;
- [ ] migrazione da config esistenti;
- [ ] validazione backend;
- [ ] validazione UI;
- [ ] scrittura atomica;
- [ ] comportamento su file mancante;
- [ ] comportamento su JSON corrotto;
- [ ] fallback compatibile con release precedente;
- [ ] backup/restore;
- [ ] dati sensibili classificati;
- [ ] renderer/consumer testati;
- [ ] device già consegnati considerati.
