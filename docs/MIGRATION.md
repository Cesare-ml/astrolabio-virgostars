# Migrazione dal monorepo VirgoStars

## Baseline verificata (14 novembre 2026)

- Repository storico: \`Cesare-ml/virgo-stars\`, branch \`master\`, directory \`astrolabio/\`.
- Tree sorgente Astrolabio analizzato: \`bc0268be3794833c59cd40306b5cfeec76cb9586\`.
- Il tree conteneva 660 file e anche asset/runtime generati: non tutti vanno trasferiti indistintamente.
- Il prodotto operativo resta sulla baseline 1.0.26; **nessuna release e nessun aggiornamento dei device** è autorizzato dalla sola estrazione.
- Repository del feed stable/lab: \`Cesare-ml/astrolabio-virgostars-updates\`. Non modificarlo durante M1.

## Stato attuale della migrazione

Nel ramo \`migration/extract-core-from-virgo-stars\` sono stati importati i primi 72 file originali, tra cui:

- package backend e lockfile;
- API Express, controller, config e test safety;
- loop di rendering e modalità orologio/portali/angelico;
- template browser;
- bootstrap Angular, routing, ambienti, tsconfig e proxy.

Il **sistema non è ancora autonomo né distribuibile**: mancano gli altri componenti Angular, gli asset statici, codice driver e provisioning, la riproducibilità delle dipendenze condivise e la nuova configurazione di build root.

## Continuare l'importazione da un checkout locale

Serve un checkout del repository sorgente con accesso autorizzato. Il seguente comando è compatibile con Windows 11 avendo Node 20+:

\`\`\`powershell
node scripts/import-from-virgo-stars.mjs --source ..\virgo-stars
\`\`\`

È una simulazione: elenca file mancanti o divergenti, senza modificare nulla.

Per copiare **solo i file mancanti** (senza sovrascrivere file già presenti):

\`\`\`powershell
node scripts/import-from-virgo-stars.mjs --source ..\virgo-stars --apply
\`\`\`

Il tool esclude output generati, vecchie routine, asset QR locale e file evidentemente sensibili. **Non pulisce e non modifica** il monorepo. Rivedere con attenzione modifiche, asset binari, licenze di librerie e segreti prima del commit.

## Decoupling necessario

1. **Build Angular.** Estrarre da \`virgo-stars/angular.json\` il progetto \`astrolabio-frontend\`, correggendo tutti i path \`astrolabio/frontend\` verso \`frontend\`. Non dipendere da \`public/\` o CSS esterni al repository; localizzare solo gli asset necessari.
2. **Dipendenze.** Creare un \`package.json\` root e lockfile indipendenti. Il package storico dipende da \`file:../../shared/grafici-astrologici/dist/grafici-astrologici\`: rimuovere il riferimento relativo e utilizzare una release/versione esplicita del pacchetto condiviso, oppure estrarre la parte di rendering necessaria. Non sostituire silenziosamente librerie con API incompatibili.
3. **Backend.** Verificare \`server.js\`, \`routines/build-angular-lib.js\`, \`scripts/compile-rpi.sh\`, \`scripts/crea-bundle-rpi.sh\` e il runtime Node/browser per percorsi implicitamente basati sul monorepo.
4. **Driver/host.** Copiare e verificare driver e-ink, script Wi-Fi, RTC, button, updater, provisioning. Non mettere output render, cache, dati personali o segreti sotto versionamento.
5. **Feed.** Conservare il feed \`lab\`/\`stable\` nell'apposito repository, senza cambiare namespace, modello o URL finché i device legacy non sono stati validati.
6. **Integrazione sito.** Il sito avrà collegamenti e API documentate verso Astrolabio; non compilerà né rilascerà più il software dispositivo. Rimuovere il duplicato dal sito *solo dopo* il cutover.

## Acceptance gates

| Gate | Evidenza richiesta |
| --- | --- |
| Porting | inventario file e licenze, differenze motivate |
| Backend | \`cd backend && npm ci && npm run test:safety\` |
| Frontend | \`npm ci && npm run build:astrolabio\` da root |
| Bundle | build 6p e 7.8p da checkout isolato e secret scan |
| Device | QA canary su Raspberry Pi, RTC/Wi-Fi/display/button |
| Aggiornamenti | oldest-field → bridge, staging lab, rollback |
| Pubblicazione | approvazione esplicita, poi feed stable |

La sequenza completa di collaudo resta documentata in \`virgo-stars/docs/astrolabio/TESTING_AND_ACCEPTANCE.md\`; va portata qui durante il passaggio successivo. Nessun GitHub Actions: build e QA in ambienti locali controllati.

## Politica di rollback

Fino al cutover il monorepo è source of truth per la release installata. In caso di problemi non cambiare symlink \`current\` né feed stable: interrompere il porting e tornare al commit precedente del ramo, preservando \`~/.vs-astrolabio\` e \`/opt/vs-astrolabio/shared\`.
