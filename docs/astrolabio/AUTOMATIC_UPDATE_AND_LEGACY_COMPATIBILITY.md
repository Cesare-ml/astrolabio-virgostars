# Astrolabio — aggiornamenti automatici e compatibilità legacy

Ultima revisione: **11 agosto 2026**

## Regola fondamentale

Ogni nuova release deve essere progettata considerando gli Astrolabi già consegnati.

Una release non è pronta finché non esiste un percorso verificato che porti il più vecchio device ancora supportato alla nuova versione senza reinstallazione completa e, salvo guasto hardware, senza rientro fisico del Raspberry Pi.

Domanda obbligatoria per ogni release:

> Qual è il percorso di aggiornamento del più vecchio Astrolabio ancora sul campo?

---

## Decisione UX

L'utente normale non deve scaricare un file su computer/telefono e poi caricarlo nell'Astrolabio.

Target:

```text
Astrolabio online
→ controllo automatico
→ aggiornamento disponibile
→ note di versione
→ Scarica
→ verifica
→ Installa
→ reboot
→ health/rollback
```

Per il consolidamento corrente **non serve installazione silenziosa**. Il device controlla autonomamente e può scaricare autonomamente, ma l'utente decide quando installare.

Il caricamento manuale resta disponibile come fallback di assistenza/recovery.

---

## Stato implementativo su `master`

Il percorso remoto non è più soltanto una bozza dormiente. Su `master` sono ora collegati:

```text
GET  /update/info
POST /update/download/start
GET  /update/download/status
POST /update/download/cancel
POST /update/install
GET  /update/install/status
```

Frontend:

```text
/update        -> UpdateComponent remoto
/manual-update -> ManualUpdateComponent fallback
```

La topbar effettua il controllo:

```text
all'apertura della UI
+ ogni 24 ore
```

Un feed irraggiungibile non blocca il device e non viene mostrato come falso “Sistema aggiornato”.

### Stato di distribuzione

Queste modifiche sono **nel sorgente `master`, non ancora dichiarate installate sugli Astrolabi già consegnati**.

La baseline applicativa resta `1.0.26` finché non viene prodotta, testata su hardware e pubblicata una release successiva.

---

## Correzione del contratto pacchetto

Il formato release corrente è:

```text
outer package .tar.gz
├── update-manifest.json
└── payload.tar.gz
    ├── bundle/
    ├── ui/
    ├── node-arm64/
    ├── start.sh
    ├── start-server.sh
    └── Caddyfile
```

Il vecchio controller remoto scaricava correttamente l'outer package ma tentava di passarlo direttamente a `vs-updater`, che invece si aspetta il payload interno.

Questo è stato corretto introducendo:

```text
services/update-package.service.js
```

Il percorso remoto ora:

1. verifica SHA-256 dell'outer package rispetto al feed;
2. legge `update-manifest.json`;
3. verifica versione, modello e `minSupportedVersion`;
4. estrae soltanto `payload.tar.gz`;
5. verifica SHA-256 e dimensione del payload;
6. scrive `update-request.json` con il path del payload interno;
7. solo allora avvia `vs-updater.service`.

Il manual updater resta separato e funzionante come fallback.

---

## Download robusto

Il downloader remoto supporta:

- progress;
- velocità/ETA in UI;
- download `.part`;
- resume via HTTP Range;
- cancel;
- verifica SHA-256 finale.

Sono stati corretti due failure mode:

### Server che ignora Range

Se esiste un `.part` ma il server risponde `200` anziché `206`, il download riparte da zero invece di appendere l'intero file a quello parziale.

### Flush del file

Il rename `.part → .tar.gz` avviene dopo il `finish` dello stream di output, non semplicemente dopo la fine della risposta HTTP.

---

## Feed reale

Esiste già il repository pubblico:

```text
Cesare-ml/astrolabio-virgostars-updates
```

con CNAME:

```text
astrolabio-updates.virgostars.it
```

Il feed canonico usa:

```text
stable/6p/latest.json
stable/7.8p/latest.json
```

### Stato sicuro corrente

I precedenti metadata `stable` puntavano a un artifact mock `1.1.0` da test.

Sono stati disattivati e oggi il feed usa:

```json
{
  "latest": null
}
```

finché non viene pubblicata una release reale verificata.

L'artifact mock obsoleto è stato rimosso.

Questo evita che `1.0.26` mostri agli utenti un falso aggiornamento.

---

## Metadata e artifact: separazione

Architettura target:

```text
astrolabio-updates.virgostars.it
└── latest.json piccoli/statici

cdn.virgostars.it/astrolabio/releases
└── pacchetti .tar.gz reali
```

I pacchetti possono essere grandi perché includono Node, browser headless, backend, UI e dipendenze; non è utile trattare il repository metadata come storage principale degli artifact.

È stato aggiunto:

```text
scripts/prepara-feed-aggiornamenti.sh
npm run prepare:update-feed
```

che trasforma i metadata prodotti dal builder in un albero pronto per la pubblicazione feed/CDN.

Lo script **prepara**, non pubblica: deploy e credenziali dello storage restano una responsabilità separata.

---

## Ordine di pubblicazione obbligatorio

Mai aggiornare `latest.json` prima che il pacchetto reale sia disponibile e verificato.

Ordine:

```text
build
→ validazione locale
→ upload artifact CDN
→ verifica URL/hash
→ installazione su device laboratorio
→ reboot/health/rollback
→ pubblicazione latest.json
```

In questo modo un device non può scoprire una release che non è ancora realmente scaricabile/testata.

---

## `latest` = prossimo update compatibile

`latest` non deve significare necessariamente “versione numericamente massima”.

Esempio:

```text
1.0.x field
→ bridge 1.1.x
→ infrastruttura nuova
→ 2.x
```

Un vecchio device può quindi ricevere una release ponte finché non soddisfa i prerequisiti della release corrente.

Il server deve conservare bridge e artifact necessari finché esistono device supportati che potrebbero averne bisogno.

---

## Oldest supported field baseline

Va mantenuta una baseline concreta del device più vecchio ancora supportato:

```text
applicationVersion
host state / provisioning generation
hardware revision
display
config fixture sanitizzate
updater host installato
```

Gate permanente:

```text
oldest supported field baseline
→ next compatible update(s)
→ current candidate
```

Questo test deve diventare parte della release engineering, non una verifica occasionale.

---

## Device già consegnati: due problemi distinti

### 1. Bridge applicativo

Una nuova release applicativa può già portare ai device legacy:

- `/update` remoto;
- pagina automatica;
- check feed;
- download diretto;
- validazione outer/inner package;
- nuove correzioni applicative.

Per arrivarci può essere necessario **un ultimo aggiornamento manuale/assistito** sui device che oggi non hanno ancora questo codice.

Dopo il bridge, gli update puramente applicativi non devono più richiedere upload manuale.

### 2. Bootstrap host

L'OTA v1 non aggiorna automaticamente:

```text
/usr/local/bin
/usr/local/lib/astrolabio
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Quindi correzioni profonde a RTC/rete/systemd/updater richiedono il passaggio alla strategia `hostSchemaVersion + Host Migrations` descritta in [HOST_MIGRATIONS_V2_DESIGN.md](HOST_MIGRATIONS_V2_DESIGN.md).

Il bootstrap host una tantum resta necessario per trasformare i legacy v1 in device pienamente migrabili.

---

## Compatibility invariants

Ogni update deve preservare:

- `~/.vs-astrolabio`;
- configurazione e-ink;
- tema utente;
- località e impostazioni;
- rete/identity salvo migration esplicita;
- possibilità di rollback applicativo;
- path di upgrade per tutte le revisioni ancora supportate.

Una nuova feature non può essere considerata completata se funziona soltanto sulle unità prodotte dopo la sua introduzione.

---

## Test automatici introdotti

Sono presenti test `node:test` per il contratto del pacchetto remoto:

```text
tests/update-package.service.test.js
```

Coprono almeno:

- package valido;
- normalizzazione `7_8p ↔ 7.8p`;
- rifiuto modello errato;
- rifiuto release che richiede una bridge version.

È presente inoltre un workflow:

```text
.github/workflows/astrolabio-update-safety-checks.yml
```

Il workflow è oggi impedito da un blocco GitHub Actions legato a billing/spending limit: il job non viene avviato. Non va interpretato come fallimento dei test.

I test del package e della persistence sono stati verificati anche fuori da Actions.

---

## Acceptance gate della prima bridge release

Prima di pubblicare un vero `latest`:

- [ ] frontend Astrolabio builda;
- [ ] backend syntax/test safety passano;
- [ ] pacchetto 6" reale costruito;
- [ ] pacchetto 7,8" reale costruito;
- [ ] feed generato con modello canonico;
- [ ] artifact caricato sul CDN;
- [ ] SHA-256 remoto verificato;
- [ ] feed inizialmente non pubblico o su canale test;
- [ ] installazione manuale su device laboratorio riuscita;
- [ ] check remoto vede correttamente la release;
- [ ] download interrotto/ripreso testato;
- [ ] installazione remota riuscita;
- [ ] reboot completato;
- [ ] backend/UI/loop verificati;
- [ ] configurazioni preservate;
- [ ] rollback provato;
- [ ] feed `stable` pubblicato solo alla fine;
- [ ] almeno una baseline field reale portata alla candidate.

---

## Prossimi passi concreti

```text
1. inventariare versioni reali dei device già consegnati
2. chiudere bug P0/P1 applicativi
3. produrre bridge candidate senza bump prematuro su master
4. build/test su Astrolabio laboratorio
5. configurare/pubblicare artifact CDN
6. test end-to-end remoto
7. pubblicare bridge stable
8. aggiornare i legacy
9. introdurre release signing
10. bootstrap Host Migrations v2
```

L'aggiornamento automatico ha priorità di prodotto superiore a nuove funzioni non necessarie al consolidamento.
