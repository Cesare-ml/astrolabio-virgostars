# Astrolabio — RTC e gestione del tempo

Ultima revisione: **11 agosto 2026**

Questa cartella contiene i **sorgenti degli helper host** usati dall'Astrolabio per leggere/impostare system clock, NTP e RTC.

La documentazione tecnica canonica e la strategia di correzione del problema di precisione osservato sul campo sono in:

- [`../../../../docs/astrolabio/TIME_RTC_AND_HOST_UPDATES.md`](../../../../docs/astrolabio/TIME_RTC_AND_HOST_UPDATES.md)
- [`../../../../docs/astrolabio/CONFIGURATION.md`](../../../../docs/astrolabio/CONFIGURATION.md)
- [`../../../../docs/astrolabio/OPERATIONS.md`](../../../../docs/astrolabio/OPERATIONS.md)

## Punto fondamentale: sorgente e copia installata sono differenti

I file in questa cartella sono sorgenti Git:

```text
astrolabio/backend/scripts/rtc/
```

Sul Raspberry il backend usa copie installate sotto:

```text
/usr/local/bin/
```

e unit/config host sotto `/etc`.

Il normale OTA applicativo v1 sostituisce `/opt/vs-astrolabio/current`, ma **non aggiorna automaticamente** queste copie host.

Quindi modificare uno script in questa cartella non significa aver corretto gli Astrolabi già consegnati. Per questo è prevista l'evoluzione verso `hostSchemaVersion` e host migrations firmate.

## Modello del tempo

L'Astrolabio usa:

1. **system clock Linux** — tempo usato dal runtime;
2. **RTC hardware Raspberry Pi 5** — continuità quando il device è spento/offline;
3. **NTP** — correzione online;
4. **impostazione manuale** — fallback controllato dall'utente.

Flusso concettuale offline:

```text
RTC -> system clock -> calcoli/render Astrolabio
```

Flusso concettuale online:

```text
RTC -> system clock
NTP -> system clock
system clock -> RTC secondo policy
```

### Cosa NON garantisce l'RTC da solo

La presenza della batteria RTC non implica una precisione sub-secondo perfetta né assenza di drift nel tempo.

Sono problemi differenti:

- fase/quantizzazione del secondo durante lettura/scrittura;
- eventuali scritture `system -> RTC` in momenti non controllati;
- troncamenti applicativi;
- drift fisico dell'oscillatore su ore/giorni.

Non applicare compensazioni fisse come `+0.5s` senza misure su hardware.

## Script sorgente

### `astrolabio-time-status.sh`

Legge lo stato del tempo e produce coppie `key=value` consumate da `time.controller.js`.

La copia installata attesa è:

```text
/usr/local/bin/astrolabio-time-status
```

Campi usati dal backend includono:

```text
system_utc_iso
system_unix_ms
timezone
ntp
ntp_synced
rtc_device
rtc_raw
```

### Limite di precisione corrente

`system_unix_ms` è costruito dai secondi Unix moltiplicati per `1000`; non contiene quindi una misura reale dei millisecondi.

Questo script non è sufficiente a diagnosticare scarti RTC sub-secondo.

---

### `astrolabio-set-time.sh`

Copia installata:

```text
/usr/local/bin/astrolabio-set-time
```

Uso logico:

```bash
sudo astrolabio-set-time "2026-08-11T14:30:00Z"
```

La catena corrente normalizza l'input a precisione del secondo.

Azioni attese:

1. disabilita NTP;
2. imposta system clock;
3. scrive system clock nel RTC.

Questa operazione cambia la sorgente autorevole del tempo e non deve essere chiamata automaticamente come tentativo di “correggere” un piccolo drift non misurato.

---

### `astrolabio-set-time-auto.sh`

Copia installata:

```text
/usr/local/bin/astrolabio-set-time-auto
```

Riattiva NTP tramite `timedatectl`.

L'attivazione NTP non significa sincronizzazione istantanea: verificare separatamente `NTPSynchronized`/stato API.

---

### `astrolabio-save-system-to-rtc.sh`

Copia installata:

```text
/usr/local/bin/astrolabio-save-system-to-rtc
```

Esegue la scrittura system → RTC, tipicamente tramite:

```bash
hwclock --systohc
```

È un'operazione esplicita. Evitare di usarla ripetutamente senza una policy perché una scrittura in una fase arbitraria del secondo è una delle aree da misurare nel problema RTC attuale.

---

### `astrolabio-sync-system-to-rtc.sh`

Helper pensato per attendere una sincronizzazione NTP valida e poi salvare il system clock nell'RTC.

La logica generale è corretta, ma il comportamento temporale reale di `hwclock --systohc` e del driver RTC deve essere misurato su hardware prima di introdurre compensazioni.

---

### `astrolabio-sync-system-to-rtc.service.sh`

Non è semplicemente un unit file statico: è sorgente/installer che genera o installa il servizio systemd relativo alla sincronizzazione.

Questo significa che una sua modifica appartiene al **livello host**, non soltanto alla release applicativa.

## API già implementate

Il backend espone realmente:

```text
GET  /time/now
GET  /time/status
POST /time/manual
POST /time/auto
POST /time/save-rtc
```

Non sono più soltanto “API suggerite”.

Via Caddy, sul device:

```text
/api/time/...
```

## Provider del backend

`controllers/time.controller.js` usa due provider:

```text
system
mock
```

`system` viene scelto quando tutti gli helper richiesti esistono.

`mock` viene scelto:

- in sviluppo esplicito;
- su Windows;
- anche su Linux se manca uno degli helper richiesti.

### Diagnostica obbligatoria sul Raspberry

```bash
curl -fsS http://127.0.0.1:3000/time/status | jq '.data.provider'
```

Output atteso:

```text
"system"
```

Se un device reale risponde `mock`, il sottosistema tempo è mal provisionato anche se l'API restituisce `ok: true`.

## UI orario

La pagina `/rtc`/`/time`:

- mostra stato system/NTP/RTC;
- può impostare UTC manualmente;
- può riattivare NTP;
- può salvare system → RTC;
- confronta il tempo Astrolabio con il browser.

Il confronto browser:

1. chiama `/time/now` una volta;
2. calcola un offset rispetto a `Date.now()`;
3. fa avanzare il clock localmente.

Soglie UI correnti:

```text
< 5 s   -> allineato
< 60 s  -> drift
>= 60 s -> errore
```

Questa è diagnostica utente grossolana, non una misura metrologica. Non usarla per validare correzioni da centinaia di millisecondi.

## Requisiti host

Hardware:

- Raspberry Pi 5;
- batteria RTC collegata al connettore BAT.

Software:

- Raspberry Pi OS compatibile;
- systemd;
- `timedatectl`;
- `hwclock` quando richiesto.

Verifiche:

```bash
which hwclock
ls -l /dev/rtc*
timedatectl
```

Su sistemi in cui `hwclock` non è disponibile verificare il package corretto per la distribuzione in uso prima di installare pacchetti ad hoc.

## Privilegi

Il backend non deve ricevere root generale.

Il modello attuale usa `sudo -n` verso helper specifici e una sudoers limitata.

Regola:

```text
UI -> Express non privilegiato -> helper allowlisted -> operazione root minima
```

Non allargare la sudoers per risolvere rapidamente un problema di provisioning.

## Piano corretto per il problema RTC osservato

Prima della correzione definitiva:

1. device di sviluppo, non cliente;
2. misura ad alta risoluzione del realtime e monotonic;
3. traccia letture/scritture RTC;
4. almeno ~30 reboot offline controllati;
5. test power cycle;
6. test NTP online;
7. misura drift su ore/giorni;
8. separazione errore di fase vs drift fisico.

Soltanto dopo fissare una soglia di accettazione e la soluzione tecnica.

## Distribuzione della correzione ai device esistenti

Due livelli possibili:

### Fase applicativa

Se il runtime `vs` può leggere `/dev/rtc0`, valutare una misura/correzione applicativa distribuibile con l'OTA corrente, senza modificare subito il system clock.

### Fase host definitiva

Dopo bootstrap updater v2, installare un servizio host versionato che gestisca:

- boot offline;
- NTP;
- RTC;
- qualità della sorgente;
- phase/drift calibration;
- diagnostica;
- policy di scrittura RTC.

Target dati:

```text
timeSource
timeQuality
estimatedErrorMs
rtcDriftPpm
lastRtcCalibrationAt
```

## Regole di modifica

- non promettere precisione non misurata;
- non assumere che `hwclock --systohc` sia neutro rispetto alla fase del secondo;
- non aggiornare soltanto questi sorgenti pensando di aver aggiornato i device installati;
- non usare fallback mock in produzione come stato sano;
- non ampliare privilegi sudo;
- non registrare dati sensibili;
- testare offline, online, reboot e power cycle;
- coordinare ogni modifica host con la strategia `hostSchemaVersion`.
