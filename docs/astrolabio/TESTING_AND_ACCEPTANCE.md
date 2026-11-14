# Testing, collaudo e criteri di accettazione dell'Astrolabio

Ultima revisione: **11 agosto 2026**

## Scopo

L'Astrolabio è un prodotto hardware/software. Il fatto che frontend e backend compilino non è sufficiente per dichiarare una release pronta o un'unità pronta per la consegna.

Questo documento definisce una strategia di test su quattro livelli:

1. test software ripetibili senza hardware;
2. test del bundle/release;
3. test su Raspberry Pi di sviluppo/canary;
4. collaudo finale della singola unità fisica.

L'obiettivo è ridurre regressioni su display, RTC, Wi-Fi, configurazioni persistenti e updater, cioè sulle aree che possono lasciare un dispositivo remoto inutilizzabile.

---

## Principio: testare il prodotto, non soltanto il processo Node

Le superfici principali sono:

```text
UI locale
API locale
configurazione persistente
motore astrologico
renderer
browser headless
file immagine
pannello e-ink
Wi-Fi / captive portal
RTC / NTP / system clock
pulsante / LED
systemd
updater / rollback
filesystem / power loss
```

Una release può essere corretta in una superficie e rotta in un'altra.

---

## Livello 1 — test software senza hardware

Questi test devono poter girare su una macchina di sviluppo o in CI.

### Configurazioni

Verificare almeno:

- file assente → inizializzazione da `.example`;
- JSON valido;
- JSON vuoto;
- JSON corrotto;
- proprietà aggiuntive legacy;
- configurazione di una release precedente;
- scrittura interrotta simulata;
- migrazione schema quando verrà introdotta;
- preservazione di `temaUtente` assente/presente.

Il bug corrente di `/configs/eink/init` dimostra che il caso "prima inizializzazione" deve avere un test dedicato.

### API

Testare:

```text
GET /health
GET/POST /configs
GET /configs/device-info
GET/POST /configs/eink
POST /configs/eink/init
GET /astrolabio
POST /astrolabio/config
GET /posizioni/*
GET/POST /wifi/* in mock
GET/POST /time/* in mock
GET/POST /manual-update/* in modalità sviluppo
```

Per ogni endpoint verificare:

- status HTTP;
- forma della risposta;
- body invalido;
- input mancante;
- errori sanitizzati;
- nessuna password/token nei log.

### Renderer

Ogni renderer dovrebbe essere invocabile con un comando `render-once` o test equivalente, evitando di dover avviare un loop infinito.

Modalità correnti:

- `orologio`;
- `radix+transiti`;
- `transiti+sizigia`;
- `ore-planetarie`;
- `orologio-portali`;
- `ore-angeliche`.

Casi minimi:

- località valida;
- località mancante;
- timezone diversa da Europe/Rome;
- cambio giorno;
- emisfero nord/sud;
- tema utente assente/presente quando rilevante;
- configurazione custom assente;
- `changed=true`;
- `changed=false`;
- browser headless non disponibile;
- output path non scrivibile.

### Orologio dei Portali

A input temporale fissato verificare:

- ora reale;
- portale minuto;
- portale secondo se abilitato;
- numerologia data;
- zeri esclusi dalla sommatoria come previsto dal codice corrente;
- fase lunare;
- Sole/Luna;
- ora planetaria;
- pianeta del giorno;
- pianeta/ciclo dell'anno;
- timezone e coordinate.

Sono particolarmente importanti test di boundary a:

```text
xx:xx:59 -> minuto successivo
23:59:59 -> giorno successivo
fine mese
fine anno
cambio ora legale
```

### Orologio Angelico

A snapshot astrologico fissato verificare:

- angelo derivato dalla longitudine solare;
- arcangelo derivato dal pianeta dell'ora;
- settori delle ore planetarie;
- etichette e rotazioni;
- output stabile a input identico.

### Golden test grafici

Per quadranti visualmente complessi introdurre immagini golden intenzionali e chiaramente separate dagli export runtime.

Regola:

```text
fixture sorgente != output runtime != golden approvato
```

Un golden deve specificare:

- renderer/versione;
- dimensione;
- località;
- datetime UTC;
- timezone;
- configurazione;
- eventuale tema;
- checksum dell'immagine.

---

## Livello 2 — test del bundle

Il test deve partire dal pacchetto realmente prodotto da:

```text
astrolabio/backend/scripts/crea-bundle-rpi.sh
```

Non basta testare la working tree.

### Verifiche statiche

Per ogni modello:

- `update-manifest.json` valido;
- semver valida;
- modello corretto;
- `minSupportedVersion` coerente;
- SHA256 corretto;
- size corretta;
- `payload.tar.gz` estraibile;
- `start.sh` eseguibile;
- `start-server.sh` eseguibile;
- `Caddyfile` valido;
- UI presente;
- `bundle/package.json` presente;
- Node ARM64 presente;
- browser Playwright presente;
- driver necessari presenti;
- nessun `.env`, token, password, chiave privata o QR operativo inatteso nel payload.

### Secret scan obbligatorio

La scansione va fatta **sul payload finale**, non soltanto sulla working tree.

Da cercare almeno:

```text
.env
PRIVATE KEY
Bearer
Authorization
password=
wifi
ssid
sk-
github token patterns
JWT-like strings
```

I falsi positivi vanno classificati; non disattivare genericamente la scansione.

### Smoke del bundle

Quando possibile eseguire la release estratta con:

- backend su porta temporanea/test;
- UI servibile;
- render simulato senza `RPI_MODE=true`;
- configurazioni temporanee isolate.

---

## Livello 3 — Raspberry Pi di sviluppo / canary

Prima di qualsiasi rollout su unità cliente una release che tocca Astrolabio deve passare da almeno un dispositivo non critico rappresentativo.

### Boot

Verificare:

- `astrolabio-device-init.service`;
- `vs-backend.service`;
- `vs-ui.service`;
- `vs-loop-prestart.service`;
- `vs-loop.service`;
- eventuale button service;
- nessun restart loop continuo;
- primo frame raggiunto;
- marker ready generato;
- LED passa dallo stato boot a pronto.

### Backend/UI

```bash
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1/api/health
curl -I http://127.0.0.1/
```

Controllare che la versione restituita sia quella attesa.

### Configurazione persistente

Prima e dopo update confrontare checksum/semantica di:

```text
/home/vs/.vs-astrolabio/settaggi.config.json
/home/vs/.vs-astrolabio/grafico.config.json
/home/vs/.vs-astrolabio/temaUtente.config.json
/home/vs/.vs-astrolabio/e-ink.config.json
```

Non confrontare i segreti della rete in log pubblici.

### Display

Per ogni modalità supportata:

1. impostare configurazione controllata;
2. attendere il render;
3. verificare output file;
4. verificare refresh fisico;
5. verificare orientamento e crop;
6. verificare assenza di aggiornamenti inutili quando `changed=false`;
7. osservare ghosting/anomalie visive.

### Wi-Fi

Testare:

- boot in AP;
- accesso captive portal;
- scansione;
- connessione a rete client;
- reboot con rete salvata;
- Internet assente ma LAN disponibile;
- forget client;
- ritorno AP;
- toggle Wi-Fi dal pulsante;
- factory reset Wi-Fi con sequenza fisica.

### Time provider

Su un device produttivo il provider deve essere:

```text
system
```

Un provider `mock` su Raspberry Pi va trattato come errore di provisioning/host, non come normale fallback.

Verificare:

- `/time/status`;
- presenza RTC;
- NTP enabled/synced coerente;
- impostazione manuale;
- salvataggio RTC;
- ritorno automatico;
- reboot offline;
- power cycle offline.

### RTC sub-secondo

La UI non è lo strumento di misura.

Usare la procedura in:

- [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md);
- [RTC_TEST_LOG_2026-08-11.md](RTC_TEST_LOG_2026-08-11.md).

Non introdurre compensazioni fisse sulla base di un singolo campione.

---

## Test updater

L'updater è una parte safety-critical del prodotto.

### Happy path

Verificare:

1. upload;
2. validate;
3. install;
4. staging;
5. stop servizi;
6. switch `current`;
7. backend/UI health;
8. loop;
9. reboot;
10. watchdog;
11. commit `last_good_version`;
12. rimozione `pending_update`.

### Errori obbligatori

Simulare almeno:

- SHA errato;
- manifest invalido;
- modello errato;
- versione <= corrente;
- `minSupportedVersion` non soddisfatta;
- `start.sh` mancante;
- Caddyfile invalido;
- backend nuovo non parte;
- UI nuova non parte;
- spazio disco insufficiente;
- update lock già acquisito.

### Power-loss matrix

Su device di sviluppo simulare perdita di alimentazione o kill controllato almeno in questi punti:

```text
prima dello staging
durante estrazione
prima dello switch current
subito dopo switch current
prima di pending_update
con pending_update presente
prima del reboot
durante il primo boot della nuova release
```

Dopo ogni caso il dispositivo deve risultare:

- avviabile;
- raggiungibile;
- con `current` coerente;
- con una release valida;
- senza configurazioni personali corrotte.

---

## Test Host Migrations v2

Quando verranno implementate, le migrazioni host richiederanno una suite separata.

Per ogni migration:

- pristine host;
- host già migrato;
- esecuzione doppia;
- file target modificato manualmente;
- versione host precedente;
- power loss a metà;
- rollback disponibile/non disponibile;
- verifica firma fallita;
- checksum file fallito;
- permessi/sudoers validati;
- `systemd-analyze verify` sugli unit file;
- nessun cambiamento ai dati utente.

Vedere [HOST_MIGRATIONS_V2_DESIGN.md](HOST_MIGRATIONS_V2_DESIGN.md).

---

## Collaudo finale di una singola unità

Questa checklist va eseguita **sull'Astrolabio che verrà fisicamente consegnato**, non su un esemplare equivalente.

### Identità e hardware

- [ ] device ID generato e registrato internamente;
- [ ] hardware revision registrata;
- [ ] modello Raspberry Pi verificato;
- [ ] modello display verificato;
- [ ] VCOM verificato;
- [ ] batteria RTC presente;
- [ ] pulsante verificato;
- [ ] LED verificato;
- [ ] alimentatore verificato;
- [ ] storage/spazio libero verificati.

### Sistema

- [ ] boot pulito senza errori critici;
- [ ] tutti i service necessari attivi;
- [ ] `provider=system` per il tempo;
- [ ] `/health` 200;
- [ ] UI raggiungibile;
- [ ] captive portal raggiungibile in AP;
- [ ] device config leggibile;
- [ ] JSON persistenti validi.

### Display

- [ ] primo frame corretto;
- [ ] orientamento corretto;
- [ ] padding corretto;
- [ ] scala corretta;
- [ ] nessun difetto evidente del pannello;
- [ ] almeno un render per ogni modalità venduta/abilitata;
- [ ] no refresh continuo anomalo.

### Ora

- [ ] ora locale visualizzata coerente con località configurata;
- [ ] confronto con browser entro la policy del prodotto;
- [ ] RTC rilevato;
- [ ] reboot offline riuscito;
- [ ] power-off di prova e riaccensione senza perdita grossolana dell'ora;
- [ ] eventuale NTP sincronizza correttamente;
- [ ] nessun provider mock.

### Rete

- [ ] AP generato;
- [ ] credenziale iniziale conforme alla policy;
- [ ] captive portal;
- [ ] scansione reti;
- [ ] connessione client;
- [ ] reboot e riconnessione;
- [ ] recupero AP;
- [ ] nessuna credenziale del collaudo lasciata sul device se non prevista.

### Pulsante

- [ ] click breve → shutdown;
- [ ] hold 5 s → Wi-Fi toggle;
- [ ] multi-click → factory reset Wi-Fi;
- [ ] input ignorato durante boot;
- [ ] LED coerente.

### Update/recovery

- [ ] release/versione registrata;
- [ ] `last_good_version` valida;
- [ ] update path verificato almeno sulla stessa hardware revision;
- [ ] nessun `pending_update` residuo;
- [ ] nessun `update.lock` anomalo;
- [ ] spazio sufficiente per un aggiornamento futuro.

### Consegna

- [ ] configurazione cliente prevista presente;
- [ ] dati di test rimossi;
- [ ] log diagnostici non contengono segreti superflui;
- [ ] materiale utente coerente con la versione;
- [ ] data QA registrata;
- [ ] versione software registrata;
- [ ] eventuali limitazioni note annotate internamente.

---

## Criterio release READY

Una release Astrolabio è `READY` soltanto quando:

```text
software checks PASS
bundle checks PASS
secret scan PASS
canary hardware PASS
render matrix PASS
time/RTC regression PASS
Wi-Fi regression PASS
button regression PASS
update happy path PASS
rollback PASS
power-loss minimum matrix PASS
known issues reviewed
release notes complete
```

Per una modifica confinata e a basso rischio alcune prove fisiche possono essere ridotte, ma la decisione va motivata nel release record.

Una modifica a questi componenti richiede sempre hardware QA:

```text
scripts/e-ink-updater
routines/astrolabio.js
renderer headless/browser
scripts/wifi
scripts/rtc
scripts/button
scripts/updater
systemd units
Caddyfile generation
config schema/display calibration
```

---

## Release record

Ogni release dovrebbe produrre un record del tipo:

```yaml
version: 1.x.y
commit: <sha>
builtAt: <utc>
builder: <ci-or-workstation-id>
models:
  - 6p
hostSchemaRequired: 1
canaryDeviceId: <internal-id>
hardwareRevision: ASTROLABIO-HW-R1
tests:
  software: pass
  bundle: pass
  display: pass
  rtc: pass
  wifi: pass
  button: pass
  update: pass
  rollback: pass
knownLimitations: []
approvedAt: <utc>
```

Il record non deve contenere password Wi-Fi, tema natale del cliente o altri dati personali non necessari.