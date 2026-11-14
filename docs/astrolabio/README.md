# Astrolabio Virgo Stars

Ultima revisione: **11 agosto 2026**

Documentazione tecnica canonica del sottosistema `astrolabio/`.

L'Astrolabio è già un prodotto autonomo e vendibile senza IA. La fase corrente è:

```text
consolidamento
→ aggiornabilità dei device già consegnati
→ bug fix
→ QA hardware
→ produzione sostenibile
→ impostazioni utili
```

Principio permanente:

> una release non è pronta finché non esiste un percorso verificato per il più vecchio Astrolabio ancora supportato.

---

## Da leggere adesso

| Documento | Scopo |
|---|---|
| [BRIDGE_CANDIDATE_1_0_27.md](BRIDGE_CANDIDATE_1_0_27.md) | checklist eseguibile della prima bridge candidate; `1.0.27` resta nome di lavoro finché non supera hardware test |
| [ROADMAP.md](ROADMAP.md) | ordine operativo dal consolidamento al micro-lotto |
| [AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md) | feed remoto, bridge applicativa, oldest field baseline e compatibilità futura |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md) | separa OPEN, fixed-on-master e verified-on-field |
| [PRODUCT_CONSOLIDATION_PRODUCTION_AND_PRICING.md](PRODUCT_CONSOLIDATION_PRODUCTION_AND_PRICING.md) | produzione, BOM, micro-lotti e pricing 899/999 |
| [TESTING_AND_ACCEPTANCE.md](TESTING_AND_ACCEPTANCE.md) | QA software/hardware e collaudo per unità |

Documenti di architettura/operazioni:

- [CODE_MAP.md](CODE_MAP.md)
- [DEVICE_LIFECYCLE.md](DEVICE_LIFECYCLE.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [CONFIGURATION.md](CONFIGURATION.md)
- [API.md](API.md)
- [RENDERING.md](RENDERING.md)
- [UPDATES_AND_RECOVERY.md](UPDATES_AND_RECOVERY.md)
- [TIME_RTC_AND_HOST_UPDATES.md](TIME_RTC_AND_HOST_UPDATES.md)
- [RTC_TEST_LOG_2026-08-11.md](RTC_TEST_LOG_2026-08-11.md)
- [OPERATIONS.md](OPERATIONS.md)
- [HARDWARE_AND_DISPLAY_MATRIX.md](HARDWARE_AND_DISPLAY_MATRIX.md)
- [FIELD_SUPPORT_AND_FLEET.md](FIELD_SUPPORT_AND_FLEET.md)
- [HOST_MIGRATIONS_V2_DESIGN.md](HOST_MIGRATIONS_V2_DESIGN.md)

`PRODUCT_INTEGRATION_AND_EVOLUTION.md` resta materiale futuro e non è parte del percorso critico corrente.

---

## Baseline

`astrolabio/backend/package.json` resta volutamente:

```text
version = 1.0.26
channel = stable
```

Non viene incrementato solo perché le modifiche sono mergeate. Il nome **Bridge Candidate 1.0.27** diventa una versione reale soltanto dopo build e hardware E2E.

---

## Stato del consolidamento su `master`

Sono già presenti nel sorgente:

### Persistence e runtime

- write JSON atomico;
- backup `.bak` last-known-good;
- recovery da config corrotta;
- config lette dentro il recovery boundary del loop;
- intervallo refresh validato;
- heartbeat reale del loop;
- `GET /health/loop`;
- invio driver e-ink tramite `execFile` senza interpolazione shell.

### Device/config

- fix first-init e-ink;
- normalizzazione alias display ai boundary principali;
- coordinate 0 valide;
- ricerca località ripulita;
- label E/O corrette;
- provider time fail-closed in produzione se il provisioning host è incompleto;
- proxy dev riallineato alla porta `3000`.

### Update

- `/update` remoto attivo;
- `/manual-update` fallback;
- check feed dalla UI;
- download dal device con resume/progress/cancel;
- validazione outer package + inner payload;
- compatibilità modello/versione/minimo;
- shell installer compatibile con alias 7,8";
- wrapper build compatibile con `current`;
- script di preparazione feed/CDN.

### Feed

Il repository metadata pubblico usa:

```text
astrolabio-updates.virgostars.it
```

I vecchi mock sono stati rimossi e il canale pubblico oggi è volutamente:

```text
stable/6p/latest.json   → latest: null
stable/7.8p/latest.json → latest: null
```

Nessun utente vede un aggiornamento finché non esiste una release vera e testata.

---

## Heartbeat del renderer

Il loop scrive uno stato tecnico sanitizzato in:

```text
~/.vs-astrolabio/runtime/loop-health.json
```

Contiene soltanto metadata tecnici come:

```text
lastSuccessAt
lastFailureAt
lastDisplayUpdateAt
mode
display
intervalSec
lastError tecnico
```

Non contiene tema, coordinate o contenuti astrologici.

Endpoint:

```text
GET /health/loop
```

- `200` → ultimo risultato recente e riuscito;
- `503` → heartbeat assente/stale o failure più recente del success.

Il normale `/health` **non dipende** dal loop, per mantenere compatibilità con l'updater v1 che controlla backend/UI prima di avviare `vs-loop`.

---

## Il problema legacy resta diviso in due

### Bridge applicativa

Serve portare gli Astrolabi esistenti a una release contenente:

```text
remote update
persistence robusta
heartbeat
bug fix applicativi
```

Può richiedere un ultimo update manuale/assistito sulle unità più vecchie.

### Bootstrap host

L'OTA v1 non sostituisce automaticamente:

```text
/usr/local/bin
/usr/local/lib/astrolabio
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Per correggere in futuro RTC/rete/systemd/updater host serviranno firma release + `hostSchemaVersion` + migration runner + bootstrap legacy.

---

## Prossimo gate reale

Il repository da solo non può completare i prossimi step.

Ora servono:

```text
1. inventario versioni/stato dei device consegnati
2. completamento test RTC
3. npm run test:safety
4. frontend production build
5. build candidate 6"
6. build candidate 7,8"
7. artifact su CDN + feed LAB
8. E2E su Astrolabio 6"
9. E2E su Astrolabio 7,8"
10. oldest-field → bridge
```

La sequenza completa con comandi e criteri è in [BRIDGE_CANDIDATE_1_0_27.md](BRIDGE_CANDIDATE_1_0_27.md).

---

## Stato test

Sono presenti test per:

- package update/compatibilità;
- persistence/recovery;
- loop heartbeat.

Comando:

```bash
cd astrolabio/backend
npm run test:safety
```

GitHub Actions continua a non avviare i runner per un blocco billing/spending limit dell'account; non va confuso con un test applicativo fallito.

---

## Principio operativo

```text
merged
≠ packaged
≠ hardware-tested
≠ published
≠ installed on field
```

La bridge sarà realmente completata quando almeno una baseline field rappresentativa sarà stata portata alla nuova release e avrà ottenuto il nuovo percorso di update remoto senza perdere configurazioni o funzionalità.
