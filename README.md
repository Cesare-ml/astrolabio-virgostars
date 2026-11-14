# Astrolabio VirgoStars

Repository indipendente del dispositivo **Astrolabio VirgoStars** (Raspberry Pi, display e-ink, backend Node/Express, frontend Angular e updater).

## Origine e stato

- Sorgente storico: [`Cesare-ml/virgo-stars/astrolabio`](https://github.com/Cesare-ml/virgo-stars/tree/master/astrolabio).
- Documentazione tecnica: `virgo-stars/docs/astrolabio/`.
- Feed aggiornamenti, mantenuto separato: [`astrolabio-virgostars-updates`](https://github.com/Cesare-ml/astrolabio-virgostars-updates).
- Baseline applicativa storica: **1.0.26**. La migrazione del codice non autorizza di per sé alcun incremento di versione né pubblicazione OTA.

## Obiettivo dell'estrazione

Questo repository deve diventare la **source of truth** esclusiva per backend, UI, renderer, build, driver, provisioning, documentazione e test Astrolabio. Il sito VirgoStars deve mantenere soltanto l'integrazione commerciale/documentale e link espliciti al prodotto, senza compilarne il firmware o contenere copie del runtime.

Il lavoro procede per gate; fino al collaudo e al cutover il repository storico resta la baseline di produzione. Non pubblicare pacchetti sul feed stable e non rimuovere file dal monorepo prima della verifica di equivalenza.

## Vincoli inderogabili

1. Preservare le configurazioni persistenti in `~/.vs-astrolabio/` e lo stato sotto `/opt/vs-astrolabio/shared/`.
2. Preservare compatibilità dell'updater con il **più vecchio dispositivo supportato** (bridge legacy).
3. Non modificare host/systemd/sudoers come effetto collaterale di una release applicativa v1.
4. Mantenere `stable` inattivo finché la build non supera test software, bundle, canary Raspberry Pi, Wi-Fi, RTC, display, update e rollback.
5. Non usare GitHub Actions per i processi di build/release. Eseguire build e collaudo in ambiente controllato.

## Roadmap

- [ ] **M1 · Porting dei sorgenti:** backend, frontend, renderer, driver, documentazione, script e asset necessari tracciati nel repository.
- [ ] **M2 · Autonomia di build:** `package.json`, `angular.json`, asset, lockfile e pacchetti condivisi risolti senza path al monorepo.
- [ ] **M3 · Parità funzionale:** test safety, build frontend, bundle 6\" e 7,8\"; confronto artefatti e secret scan.
- [ ] **M4 · QA hardware:** canary + oldest-field + update/rollback, senza distribuire ancora stable.
- [ ] **M5 · Cutover:** questa repo diventa l'unica fonte dei sorgenti; nel sito restano link/API/integrazioni senza duplicati.

Per il percorso di estrazione leggere `docs/MIGRATION.md`. Le future modifiche seguono PR piccole con test e rollback esplicito.
