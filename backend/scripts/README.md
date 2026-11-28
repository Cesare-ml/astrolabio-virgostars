# Script host e release dell'Astrolabio

Ultima revisione: **11 agosto 2026**

Questa cartella contiene script con responsabilità molto diverse. Alcuni costruiscono la release applicativa; altri installano o generano file privilegiati del Raspberry Pi.

La distinzione è critica per gli Astrolabi già consegnati.

## Regola fondamentale

Un file presente qui può esistere in tre forme differenti:

```text
1. sorgente Git
   astrolabio/backend/scripts/...

2. copia inclusa nella release
   /opt/vs-astrolabio/releases/<versione>/...

3. copia installata nell'host
   /usr/local/bin
   /usr/local/lib/astrolabio
   /etc/systemd/system
   /etc/sudoers.d
   /etc/astrolabio
```

Il normale updater v1 sostituisce principalmente il livello **2**. Non assumere che aggiorni automaticamente il livello **3**.

Per il disegno completo vedere:

- [`../../../docs/astrolabio/CODE_MAP.md`](../../../docs/astrolabio/CODE_MAP.md)
- [`../../../docs/astrolabio/DEVICE_LIFECYCLE.md`](../../../docs/astrolabio/DEVICE_LIFECYCLE.md)
- [`../../../docs/astrolabio/UPDATES_AND_RECOVERY.md`](../../../docs/astrolabio/UPDATES_AND_RECOVERY.md)
- [`../../../docs/astrolabio/TIME_RTC_AND_HOST_UPDATES.md`](../../../docs/astrolabio/TIME_RTC_AND_HOST_UPDATES.md)

## Mappa della cartella

```text
scripts/
├── astrolabio/        # provisioning core, systemd backend/UI/loop/device init
├── button/            # pulsante, safe shutdown, prestart e LED ready
├── e-ink-updater/     # driver/binari/script display
├── rtc/               # helper tempo/RTC e servizio sync
├── updater/           # updater, bootguard, watchdog
├── wifi/              # AP/client NetworkManager, astrolabio-net, recovery rete
├── old/               # storico, non fonte runtime
├── old-to-install-in-rpi/ # storico/transizione, non fonte runtime
├── crea-bundle-rpi.sh # build release
└── installa-bundle.sh # installazione manuale tramite protocollo updater
```

## `astrolabio/`

Contiene installer/generatori relativi al runtime principale del device, inclusi device init e unit systemd.

Una modifica a un `.service.sh` qui non cambia un'unit già installata finché non viene rieseguita una migrazione/procedura host.

## `button/`

Responsabilità fisiche:

- pulsante;
- safe shutdown;
- preparazione prima del loop;
- segnale LED ready.

Questi script fanno parte del lifecycle hardware. Non trattarli come utility opzionali durante una modifica a boot/shutdown.

## `e-ink-updater/`

Contiene driver e tool per i pannelli.

Naming corrente non uniforme:

```text
6p
7_8p / 7.8p
13.3p / 13p3
```

Non aggiungere nuovi alias. Prima normalizzare l'identificatore display end-to-end.

La sottocartella 13.3p contiene configurazione `.env` versionata da verificare/bonificare: non aggiungere segreti reali.

## `rtc/`

Vedere [`rtc/README.md`](rtc/README.md).

Gli helper vengono installati in `/usr/local/bin` e sono usati dal backend `time.controller.js`.

Il problema di precisione RTC non deve essere affrontato con offset fissi non misurati. La strategia di misura e distribuzione ai device esistenti è in `docs/astrolabio/TIME_RTC_AND_HOST_UPDATES.md`.

## `updater/`

Trusted base del protocollo di update:

```text
vs-updater.sh
vs-bootguard.sh
vs-watchdog.sh
```

Le copie effettivamente privilegiate vivono sull'host. Per passare all'updater v2 serve un bootstrap esplicito dei device v1, non basta includere uno script nuovo nella release.

Non dare al payload applicativo capacità root arbitrarie finché le release non sono firmate.

## `wifi/`

Gestione rete/AP/client e recovery tramite NetworkManager.

La rete è parte del percorso di assistenza del prodotto: la possibilità di tornare a un hotspot raggiungibile va preservata.

I file sotto `/etc/astrolabio` e `/var/lib/astrolabio` sono stato host e non vanno cancellati durante un normale application update.

## `crea-bundle-rpi.sh`

È il build path operativo rilevato per i pacchetti Astrolabio.

La build corrente include tra l'altro:

- backend;
- frontend già compilato;
- Node ARM64;
- Firefox Playwright;
- driver;
- start scripts;
- Caddyfile;
- manifest e checksum.

`backend/package.json` dichiara invece `scripts/compile-rpi.sh`, che non risulta presente. Correggere il mismatch prima di standardizzare una pipeline CI.

## `installa-bundle.sh`

Percorso manuale da shell che valida il pacchetto e avvia il servizio updater privilegiato.

Non deve implementare una semantica di modello/versione diversa dal controller web: oggi esistono differenze di normalizzazione del display da eliminare.

## Cartelle `old*`

`old/` e `old-to-install-in-rpi/` sono materiale storico/transitorio.

Non:

- copiarle in nuove procedure senza verifica;
- usarle come fonte di verità perché “sembrano più complete”;
- cancellarle prima di aver verificato riferimenti da installer/device vecchi.

Target: spostare lo storico in una forma esplicitamente archivistica dopo l'inventario.

## Quando una modifica è un application change

Esempi:

```text
controller Express
renderer
Angular
asset/template
calcolo JS
```

Se tutto ciò che viene eseguito vive sotto la release `current`, il normale OTA può distribuirla.

## Quando una modifica è un host change

Esempi:

```text
/usr/local/bin helper
systemd unit
sudoers
NetworkManager provisioning
RTC service
boot/shutdown
updater trusted
```

In questo caso chiedersi sempre:

1. come viene installato sul device nuovo?
2. come viene aggiornato sul device già consegnato?
3. qual è la versione host minima?
4. è idempotente?
5. cosa succede se manca alimentazione a metà?
6. esiste rollback/forward recovery?
7. il pacchetto è autenticato prima di eseguire root?

## Regole operative

- non eseguire script di provisioning alla cieca su un device cliente;
- fare backup dei file host che verranno sostituiti;
- non ampliare sudoers per comodità;
- non versionare password, token, QR o `.env` operativi;
- preferire installer idempotenti;
- separare unit file dai comandi che li installano;
- aggiungere self-test dopo ogni host change;
- verificare un device non critico prima del rollout;
- aggiornare `docs/astrolabio/` insieme a ogni cambiamento del lifecycle host.
