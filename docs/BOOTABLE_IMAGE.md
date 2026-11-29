# Distribuire un Astrolabio VirgoStars installabile su microSD

**Stato:** esiste un'immagine da 32 GB di un Raspberry Pi configurato per l'utilizzo in produzione, come confermato dal proprietario. Non è ancora disponibile pubblicamente: si sta valutando una soluzione di hosting affidabile e gratuita. La verifica dell'immagine specifica per redistribuzione e compatibilità hardware resta da documentare.

## .img.xz, non ISO

Su Raspberry Pi si distribuisce normalmente l'immagine intera del disco `.img`, comprimendola in `.img.xz` per il download. `.iso` è il formato usuale degli installer PC e non è il formato appropriato come percorso principale di distribuzione di una microSD Raspberry Pi. L'utente potrà scegliere **Use Custom / Usa immagine personalizzata** in [Raspberry Pi Imager](https://www.raspberrypi.com/software/), selezionare la scheda SD e scrivere l'immagine. **La scrittura cancella tutti i dati della scheda scelta.**

## Come costruire l'immagine mantenibile

**Preferito:** build riproducibile da un'immagine ufficiale Raspberry Pi OS 64-bit con [rpi-image-gen](https://github.com/raspberrypi/rpi-image-gen), o una pipeline equivalente locale in ambiente Linux isolato. Non pubblicare una clonazione di una microSD usata per lavoro/cliente.

1. Fissare per la variante: Raspberry Pi (attualmente architettura principalmente Pi 5), revisione del display (6p/7.8p/13.3p), Raspberry Pi OS, versione del kernel, checksum della base, commit/tag del software, dipendenze e versione dei driver.
2. Preparare offline o in una build machine controllata il root filesystem: OS, driver hardware, dipendenze native, UI Angular compilata, server, renderer, browser headless, Caddy, NetworkManager, RTC, systemd e configurazioni **di default non personali**. Non copiare credenziali o database reali dal produttore.
3. Integrare un **first-boot setup idempotente**: creazione utente/password o accesso locale sicuro, chiavi SSH host nuove per dispositivo se SSH è abilitato, machine-id univoco, parametri di rete univoci, stato hotspot pulito, inizializzazione display guidata, timezone/luogo inseriti dall'utente, espansione filesystem alla capienza della scheda se supportata.
4. Evitare utenti condivisi con password predefinite, token precaricati, SSID/password del produttore, chiavi di firma e log personali. Convalidare la superficie API HTTP locale (oggi non autenticata da Caddy) prima di connettere a una rete non fidata.
5. Abilitare soltanto i servizi host necessari; verificare persistenza separata delle configurazioni. Provare reboot, assenza Internet, cambio rete, pannello con VCOM corretto, RTC, fallback AP, pulsante, aggiornamento e rollback.
6. Generare l'immagine finalizzata in ambiente di build pulito con tabella partizioni/boot verificati, controllare che si adatti alla **capacità effettiva minima** dichiarata delle microSD (due schede con la stessa etichetta nominale possono differire per settori), e provarla su una SD **diversa** da quella di sviluppo.
7. Eseguire un controllo di segreti e dati personali **dentro il filesystem dell'immagine e nei suoi layer di build**; produrre SBOM/licenze/avvisi e approvazione formale. In particolare eliminare ogni dipendenza incompatibile con la licenza scelta, inclusa Swiss Ephemeris se si intende utilizzare soltanto la propria libreria ephemeris.
8. Comprimere, calcolare checksum, pubblicare una release preliminare **solo dopo** i gate, quindi provarne l'installazione da download sulla stessa variante di hardware.

Esempio di compressione **di un file immagine già creato, sanificato e collaudato** su Linux (non legge né modifica schede fisiche):

```bash
xz -T0 -9 -k astrolabio-virgostars-rpi5-6p.img
```

Questa operazione non crea il sistema operativo né ne certifica l'avviabilità. Per generare i metadati, da un checkout del progetto:

```bash
node scripts/create-image-release-metadata.mjs \
  --image /percorso/astrolabio-virgostars-rpi5-6p.img.xz \
  --model rpi5 \
  --display 6p \
  --version 0.0.0-candidate \
  --commit FULL_GIT_COMMIT_SHA \
  --out /percorso/output-metadati
```

Lo script produce `SHA256SUMS` e `image-manifest.json` marcati **candidate/unverified**; non scansiona il contenuto dell'immagine, non pubblica e non effettua alcun flash. Non pubblicare finché build, license scan e QA non sono documentate.

## Cosa scarica e fa l'utente

1. Sceglie l'hardware e stampa gli STL compatibili da `hardware/stl/`. Assembla secondo `hardware/assembly/`.
2. Scarica dalla **Release** il file `.img.xz`, `SHA256SUMS` e le note della variante. Verifica SHA-256 del download.
3. Apre Raspberry Pi Imager, sceglie il modello, poi **Use Custom**, e seleziona l'immagine compatibile. Sceglie la microSD corretta e conferma l'operazione distruttiva.
4. Inserisce la microSD nel Raspberry, collega schermo/alimentazione, avvia e completa la configurazione iniziale **senza credenziali condivise**.
5. Verifica UI, ora, località, configurazione e-ink e avvio offline. Un'immagine funzionale deve usare defaults sicuri ma richiederà l'inserimento delle informazioni specifiche di display, fuso e luogo.

## Dove pubblicarla

Nessun servizio è stato scelto definitivamente. L'obiettivo è offrire il download gratuito anche per un file di grandi dimensioni; valutare dimensione compressa, costi di archiviazione e traffico prima di scegliere.

- **GitHub Releases**, quando ogni singolo asset è inferiore a **2 GiB** (limite di GitHub verificato al 15/11/2026), insieme a checksum e note; il codice e gli STL possono restare sullo stesso tag. Non confondere la release dell'OS con il feed OTA.
- Se l'archivio supera il limite, usare storage oggetti/CDN con URL di download diretto, integrità SHA-256 e dichiarazione trasparente della versione; in alternativa, un hosting adatto ad asset grandi.
- In seguito, si potrà offrire un **repository JSON V4 per Raspberry Pi Imager 2** con dispositivi, compatibilità, URL, dimensioni, SHA-256 e `init_format` coerente col *vero* first boot. Non inventare compatibilità o supporto a cloud-init: va implementato e testato.

## Compatibilità prevista — da verificare

| Variante | Driver presente nel sorgente | Immagine pubblicata per la variante | Collaudo documentato |
| --- | --- | --- | --- |
| Pi 5 + display 6p | Sorgenti C IT8951 | No | Da eseguire |
| Pi 5 + display 7.8p | Sorgenti C IT8951 | No | Da eseguire |
| Pi 5 + display 13.3p | Sorgenti Python; librerie native non revisionate | No | Da eseguire |

Non estendere la compatibilità ad altri Pi, display e tagli di SD senza prove reali. L'Astrolabio standalone deve funzionare senza account VirgoStars e senza dipendere dalla rete cloud per grafici/calcoli; le funzioni cloud future saranno **opzionali**.
