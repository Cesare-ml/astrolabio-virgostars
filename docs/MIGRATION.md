# Estrazione indipendente Astrolabio — stato al 14 novembre 2026

## Obiettivo
Separare il prodotto Raspberry Pi dal repository del sito `Cesare-ml/virgo-stars`. Il sito conserva solo integrazioni commerciali/documentali. Codice applicativo, build, script di dispositivo e release diventano responsabilità di `Cesare-ml/astrolabio-virgostars`. Il feed OTA resta nel repository `astrolabio-virgostars-updates`.

## Snapshot tracciabile
- Origine: `virgo-stars`, branch `master`, tree `astrolabio` `bc0268be3794833c59cd40306b5cfeec76cb9586`.
- Frontend: **118/126 file sorgente importati**, esclusi solo vecchio Wi-Fi non usato, impostazioni IDE e `.gitignore` locale.
- Backend: API, test di sicurezza originali, renderer dei quadranti e script di host (rete, RTC, pulsante, updater, watchdog, bundle) già importati; restano asset grafici, driver e-ink, librerie/cache costruite e parte del materiale hardware.
- Workspace Angular indipendente: `angular.json`, `tsconfig.json`, `package.json` e stylesheet root creati.
- Il builder Raspberry Pi usa ora `backend/../dist/astrolabio-frontend/browser`, non la root del sito.
- Versione dispositivo ancora **1.0.26**. Nessun incremento, canale stable invariato e nessuna installazione eseguita sui device.
- **Importante:** la compilazione end-to-end, i test Node, la QA Raspberry Pi e il controllo delle dipendenze non sono ancora stati eseguiti. Il contenuto di questa PR è candidato di migrazione e non distribuibile.

## Sviluppo Windows 11: repository separati
La UI utilizza `grafici-astrologici`, la cui nuova fonte autonoma è il repo `Cesare-ml/astrological-charts`. Per questa fase il TypeScript `paths` punta al checkout **fratello** `../astrological-charts/src/public-api.ts`. Non dipende più da `virgo-stars/shared`; è una dipendenza di sviluppo transitoria e **non ancora una release versionata/pinnata**.

```powershell
git clone https://github.com/Cesare-ml/astrolabio-virgostars.git
git clone https://github.com/Cesare-ml/astrological-charts.git
cd astrolabio-virgostars
git switch migration/extract-core-from-virgo-stars
node scripts/preflight-standalone.mjs --strict-charts
```

Al passaggio successivo generare e registrare un `package-lock.json` autonomo dopo `npm install`, eliminare la dipendenza dal path di sviluppo del renderer e sostituirla con una release verificata. Soltanto allora eseguire `npm run build` e `npm run test:frontend`. Il backend dispone dei test originali con `cd backend; npm ci; npm run test:safety`. **Questi comandi sono procedure da verificare**, non esiti già ottenuti.

## Tool di importazione
Con un checkout del monorepo disponibile localmente:

```powershell
node scripts/import-from-virgo-stars.mjs --source ..\virgo-stars
node scripts/import-from-virgo-stars.mjs --source ..\virgo-stars --apply
```

Il primo comando è dry-run. Il secondo importa esclusivamente file assenti; segnala divergenze e non sovrascrive. Esclude output render, cache, dati QR Wi-Fi, file sensibili e vecchio codice dichiarato obsoleto. Fare review di ogni asset/driver prima del commit.

## Blocchi aperti
1. Localizzare asset statici realmente usati: CSS, simboli/immagini/font. Preferire dipendenza/versione esplicita dal repo `astrological-assets`; evitare duplicati dal sito.
2. Verificare Angular standalone su checkout isolato, risolvere eventuali errori/import mancanti, produrre lockfile root.
3. Rendere indipendenti `backend/routines/build-angular-lib.js` (riferimento storico a `../../../shared`) e tutte le librerie necessarie a headless rendering.
4. Estrarre i driver e-ink e le dipendenze native Raspberry Pi con controllo licenze, compatibilità 6p/7.8p e verifica bundle.
5. Test safety backend, build frontend, test canary su hardware, RTC/Wi-Fi/button/display, rollback e test oldest-field → bridge.
6. Solo dopo questi gate: trasferire la source of truth e rimuovere codice Astrolabio dal monorepo. Mai cambiare `stable` o i device già consegnati senza collaudo.

## Gate minimi
- `npm run preflight:standalone` per coerenza strutturale offline (non sostituisce build).
- `node --test tests/import-from-virgo-stars.test.mjs` per import sicuro.
- `cd backend && npm ci && npm run test:safety`.
- `npm run build` con charts/assets risolti e lockfile root.
- Bundle 6p e 7.8p da checkout isolato, scansione segreti/manifest/hash.
- QA hardware e rollback provato, release feed LAB → stable solo con approvazione.

**Non usare GitHub Actions.** Usare esecuzione locale controllata con evidenze e registrazione del modello di device.

## Iterazione 15 novembre 2026 — import driver source-only

Aggiunti **30 file testuali** e-ink dalla versione storica (24 file C/header/Makefile per display 6\" e 7,8\"; 6 file Python/config testuale per 13,3\"). Conservati gli avvisi Waveshare e STMicroelectronics. Sono esclusi file `.env`, binari `.so`, compilati, asset temporanei e immagini dispositivo. Aggiunto `npm run check:drivers` e controllo `npm run preflight:opensource`. Consultare `docs/OPEN_SOURCE_READINESS.md` per i gate ancora aperti. Nessuna build o QA hardware eseguita per questa iterazione.
