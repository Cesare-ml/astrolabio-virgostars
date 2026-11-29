# Astrolabio indipendente: integrazione graduale dei moduli VirgoStars

## Obiettivo

Astrolabio VirgoStars è una appliance **offline-first**: il core deve avviarsi, calcolare e renderizzare grafici, salvare temi localmente e comandare il display senza dipendenze dal sito web e senza login cloud. Le interfacce dei quattro progetti indipendenti saranno versionate e integrate a poco a poco. **Il funzionamento autonomo della migrazione non è ancora dimostrato da build/hardware QA.**

| Modulo indipendente | Repository | Ruolo richiesto | Dipendenza attuale da sostituire |
| --- | --- | --- | --- |
| Assets | [astrological-assets](https://github.com/Cesare-ml/astrological-assets) | Simboli, texture, font, manifest asset con licenze approvate | Copie in `backend/node-cache`, `views/assets`, `public` |
| Ephemeris | [VirgoStars-Ephemeris](https://github.com/Cesare-ml/VirgoStars-Ephemeris) | Calcolo astronomico deterministico e offline, con API Node/Rust WASM o N-API verificata su ARM64 | `swisseph` nel backend e funzioni Swiss legacy |
| Charts | [astrological-charts](https://github.com/Cesare-ml/astrological-charts) | Renderer grafici/UI e headless per e-ink | Alias TypeScript `../astrological-charts/src/public-api.ts` e `../../../shared` nello script build |
| Functions | [astrological-functions](https://github.com/Cesare-ml/astrological-functions) | Calcoli astrologici puri: case, aspetti, dignità, ore planetarie, sinodi e altri risultati supportati | Funzioni duplicate in `backend/services/astrology`, helpers e frontend |

La separazione desiderata: `ephemeris` restituisce **posizioni e velocità astronomiche**, `functions` implementa **regole astrologiche**, `charts` rende **modelli di dati**, `assets` fornisce **risorse revisionate**. L'Astrolabio coordina i quattro moduli e i driver hardware.

## Ordine di integrazione

1. **Stabilizzare l'esistente**: test offline e build indipendente, lockfile, risoluzione delle dipendenze di sviluppo, fixture condivise. Definire il comportamento legacy atteso prima di sostituire algoritmi.
2. **Assets**: manifesto verificato, subset e-ink ottimizzato, possibilità di fallback senza Internet. Non includere immagini e font con diritto di redistribuzione non verificato.
3. **Charts**: dipendenza/versione pin, API compatibile front/back, adapter headless. Provare rendering 6/7.8/13.3 senza modificare le API del device.
4. **Ephemeris + Functions**: mappare tutte le API effettivamente richiamate dal backend e dalla UI; creare adapter con i nomi e le forme dei risultati legacy, fixture su date/coordinate/zone e confronto numerico entro tolleranze dichiarate. Verificare che Node ARM64 e WASM funzionino davvero offline.
5. Quando l'equivalenza è provata, rimuovere gli import Swiss e `swisseph` dalle dipendenze e **rigenerare lockfile e SBOM**; verificare il bundle completo e l'assenza di materiale Swiss. Non confondere rimozione nominale da `package.json` con rimozione effettiva dal prodotto.
6. Build riproducibile ed immagine Raspberry Pi a **versioni bloccate** per tutti i componenti; canary e test di regressione con utenti senza account cloud.

## Interfacce da definire in un contratto versionato

- `AstroInput`: data/ora UTC (precisa), località + lat/lng, timezone e opzioni.
- `EphemerisOutput`: corpo, longitudine/latitudine, velocità, frame e riferimenti temporali espliciti.
- `AstrologicalChartData`: radix/transiti, case, aspetti, configurazione e varianti.
- `AssetManifest`: identificatore/versione/checksum, licenza del singolo asset, DPI/dimensione e fallback.
- `DeviceCapabilities`: raspberry, display, driver, formato/resoluzione, RTC, refresh modes.

Nessuna API inventata va considerata già implementata. Aprire contratti soltanto contro le funzioni pubbliche verificate dei progetti indipendenti.

## Licenze e distribuzione

“Completamente libero” significa **nessuna dipendenza proprietaria non autorizzata**, possibilità di riprodurre la build, licenze open source **compatibili e rispettate**, notice/sorgenti quando richiesto, ed eventuali driver firmware redistribuibili secondo le loro condizioni. Il software libero *ha comunque delle licenze*; i diritti di Swiss Ephemeris, librerie native, font e assets devono essere verificati separatamente. L'immagine pronta è un **derivato completo dell'OS**: include anche licenze e avvisi di Raspberry Pi OS, Debian, browser, librerie e firmware.

Il bridge cloud VirgoStars deve restare opzionale e separato da accesso offline, con consenso esplicito alla sincronizzazione dei temi.
