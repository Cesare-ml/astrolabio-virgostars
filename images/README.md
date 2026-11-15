# Immagini microSD preinstallate

Non caricare immagini `.iso`, `.img`, `.img.xz` o copie raw della SD nel repository Git: sono file grandi, difficili da revisionare e possono contenere dati personali. Usa le **GitHub Releases** (o un archivio pubblico con download diretto + checksum) soltanto dopo la revisione della release.

- Documento tecnico: [docs/BOOTABLE_IMAGE.md](../docs/BOOTABLE_IMAGE.md)
- Generatore locale di metadati/checksum: `node scripts/create-image-release-metadata.mjs --help`
- Formato consigliato: `astrolabio-virgostars-<versione>-rpi5-<display>.img.xz` per varianti realmente collaudate.
- Asset di accompagnamento: `SHA256SUMS`, `image-manifest.json`, note di rilascio, licenze/attribution e guida primo avvio.

**Non esiste ancora un'immagine pubblica già pronta** in questa cartella. Non associare un'immagine generata ai vecchi aggiornamenti OTA (`astrolabio-virgostars-updates`): un'immagine integrale della SD è un prodotto e un ciclo di rilascio distinto dai delta dell'applicazione.
