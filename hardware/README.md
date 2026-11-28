# Costruisci il tuo Astrolabio VirgoStars

Questa directory raccoglie esclusivamente il **progetto meccanico** del dispositivo per la stampa 3D, l'assemblaggio e le distinte materiali. Il software è in `frontend/`, `backend/`; la procedura per scrivere la microSD pronta è in [docs/BOOTABLE_IMAGE.md](../docs/BOOTABLE_IMAGE.md).

- [stl/](stl/) — caricare qui le parti `.stl` stampabili; ogni revisione deve corrispondere a una configurazione hardware.
- [assembly/](assembly/) — guida per assemblaggio, cablaggio sicuro, montaggio display e collaudo.
- [bom.csv](bom.csv) — inventario iniziale dei componenti (nessun modello di Raspberry, display o alimentatore viene dato per universale).

## Regole prima di pubblicare
Gli STL non sono ancora presenti: la directory è pronta per l'upload. Non inventare quote o tolleranze. Documentare versione, modello di display, dimensioni, orientamento, supporti, fissaggi, tolleranze, materiale e eventuali dipendenze del modello. Caricare soltanto file creati da noi o redistribuibili e verificare che non contengano marchi o modelli di terzi non autorizzati.

**Sicurezza:** prevedere ventilazione del Raspberry, isolamento dei circuiti, distanza dai contatti e-ink, accesso al pulsante, protezione del cavo flat e corretta alimentazione secondo le specifiche del produttore. Non improvvisare collegamenti ai GPIO, circuiti di alimentazione o VCOM del display.

Il firmware non viene distribuito tramite questa directory; eventuali immagini `.img.xz` saranno tra gli **asset della Release**, non in Git.
