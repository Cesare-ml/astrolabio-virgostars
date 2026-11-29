# Immagini microSD preinstallate

Non caricare immagini `.iso`, `.img`, `.img.xz` o copie raw della SD nel repository Git: sono file grandi, difficili da revisionare e possono contenere dati personali. Usa le **GitHub Releases** (o un archivio pubblico con download diretto + checksum) soltanto dopo la revisione della release.

- Documento tecnico: [docs/BOOTABLE_IMAGE.md](../docs/BOOTABLE_IMAGE.md)
- Generatore locale di metadati/checksum: `node scripts/create-image-release-metadata.mjs --help`
- Formato consigliato: `astrolabio-virgostars-<versione>-rpi5-<display>.img.xz` per varianti realmente collaudate.
- Asset di accompagnamento: `SHA256SUMS`, `image-manifest.json`, note di rilascio, licenze/attribution e guida primo avvio.

**Esiste già un'immagine da 32 GB di un Raspberry Pi configurato per l'utilizzo in produzione.** Non è stata ancora pubblicata: si sta valutando la migliore soluzione di hosting gratuita per permetterne il download. Prima della distribuzione pubblica restano da documentare le verifiche di sicurezza, licenze, primo avvio e compatibilità. Non associare un'immagine generata ai vecchi aggiornamenti OTA (`astrolabio-virgostars-updates`): un'immagine integrale della SD è un prodotto e un ciclo di rilascio distinto dai delta dell'applicazione.

## Distribuzione di immagini grandi con R2

Vedi [guida Git LFS e R2](../docs/LARGE_FILES_DISTRIBUTION.md) e lo script Windows `scripts/upload-image-r2.ps1`. Nessun bucket né dominio è stato creato automaticamente; default dry-run, caricamento reale esplicito solo nel bucket privato.
