# Astrolabio VirgoStars

Repository indipendente destinato al software dell'**Astrolabio VirgoStars**: dispositivo Raspberry Pi con display e-ink, frontend Angular, backend Express, rendering astrologico, controllo RTC/Wi-Fi e aggiornamenti.

## Stato

**Migrazione in corso (PR #1, non pronta alla produzione).** I primi sorgenti sono stati estratti dal monorepo [`virgo-stars`](https://github.com/Cesare-ml/virgo-stars/tree/master/astrolabio) senza rimuovere l'originale. Risultano trasferiti **118 dei 126 file del frontend storico**; gli 8 esclusi sono file IDE/ignore e vecchi componenti Wi-Fi. Backend e script principali sono presenti. I **sorgenti testuali** dei driver e-ink 6\"/7,8\"/13,3\" sono ora importati, ma i binari nativi, gli asset finali e parte del processo di build richiedono ancora verifica.

La versione applicativa storica rimane **1.0.26**. Il repository pubblico [`astrolabio-virgostars-updates`](https://github.com/Cesare-ml/astrolabio-virgostars-updates) continua a gestire il feed OTA: **non pubblicare build nel canale stable prima di QA hardware, oldest-field e rollback verificato.**

## Sviluppo locale

Per questa fase è necessario il checkout del progetto autonomo [`astrological-charts`](https://github.com/Cesare-ml/astrological-charts) come directory sorella, perché `tsconfig.json` usa temporaneamente il suo `src/public-api.ts`:

```text
workspace/
  astrolabio-virgostars/
  astrological-charts/
```

Controlli strutturali offline:

```powershell
node scripts/preflight-standalone.mjs --strict-charts
node --test tests/import-from-virgo-stars.test.mjs
```

Il workspace Angular definisce `npm run build` e `npm run test:frontend`; il backend definisce `npm run test:safety` nella sua directory. **Nessuno di questi risultati è attestato** finché non vengono installate le dipendenze, creato il lockfile root e svolte le prove sul checkout isolato.

## Organizzazione

- `frontend/` — amministrazione e visualizzazione Angular
- `backend/` — API, rendering, driver/script Raspberry Pi, test e packaging
- `public/` — CSS/asset condivisi da ricostruire con manifest verificato
- `scripts/` — preflight e importazione sicura dal vecchio repository
- `docs/MIGRATION.md` — stato dettagliato, blocchi e criteri di cutover
- `docs/astrolabio/` — documentazione di architettura e collaudo ereditata

**Principio:** merged ≠ build riuscita ≠ pacchetto verificato ≠ test su hardware ≠ release pubblicata. Preferire QA locale, non GitHub Actions.

## Pubblicazione open source

Prima di rendere pubblico il repository, consultare [il gate di pubblicazione](docs/OPEN_SOURCE_READINESS.md) e [gli avvisi di terze parti](docs/THIRD_PARTY_NOTICES.md). Nessuna release OTA è autorizzata da questi commit.

## Stampa 3D e microSD preinstallata

- [Carica STL e specifiche hardware](hardware/stl/README.md) — nessuno STL pubblicato finora.
- [Assemblaggio e distinta materiali](hardware/README.md) — configurazioni ancora da testare.
- [Guida per distribuire un'immagine `.img.xz` avviabile](docs/BOOTABLE_IMAGE.md) — pipeline descritta, nessuna immagine rilasciata.
- [Roadmap integrazione Assets/Ephemeris/Charts/Functions](docs/MODULE_INTEGRATIONS.md).
- [Metadati/checksum per un'immagine candidata](images/README.md) — script locale, non un builder né uno strumento di pubblicazione.

## File grandi (STL e immagine SD)

GitHub Desktop e STL oltre 100 MB: [guida Git LFS](docs/LARGE_FILES_DISTRIBUTION.md). Immagini Raspberry Pi fino a 32 GB: [Cloudflare R2, upload multipart e checksum](docs/LARGE_FILES_DISTRIBUTION.md). Non premere *Commit anyway* per STL non convertiti in LFS.
