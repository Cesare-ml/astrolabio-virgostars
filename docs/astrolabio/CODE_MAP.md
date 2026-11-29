# Astrolabio code map

Last revised: **August 11, 2026** (historical technical baseline)

This document maps source code to the processes actually running on Raspberry Pi. Its main purpose is to prevent confusion between repository files and installed copies.

## 1. Three levels to distinguish

```text
Git repository
    ↓ build / provisioning
Versioned application release
    ↓ current symlink
Application runtime

Git repository
    ↓ separate host installation
Operating-system files / units
    ↓ systemd / sudo
Privileged host runtime
```

### Repository

Application sources live under `backend/` and `frontend/`. Historical user-booklet material was organized under `libretto/`.

### Application release

Installed under:

```text
/opt/vs-astrolabio/releases/<version>/
/opt/vs-astrolabio/current -> releases/<version>
```

Contains backend, UI, ARM64 Node, headless browser, drivers and release startup files.

### Raspberry Pi host

Privileged or persistent files outside the release:

```text
/usr/local/bin/
/usr/local/lib/astrolabio/
/etc/systemd/system/
/etc/sudoers.d/
/etc/astrolabio/
/var/lib/astrolabio/
```

OTA v1 replaces the application release but **does not automatically update this layer**. See [RTC and time management](../../backend/scripts/rtc/README.md).

## 2. Top-level map

```text
backend/
├── controllers/
├── db/
├── helpers/
├── models/
├── routines/
├── scripts/
├── services/
├── views/
├── server.js
└── package.json
frontend/
└── src/app/
```

Historical `lib/`, `libretto/`, `_old_*` areas, `exports/` output, generated images and older controllers must be treated as legacy/artifacts unless connected to the current runtime. Check actual checkout contents.

## 3. HTTP backend

Entry point: `backend/server.js`.

Responsibilities:

- load the project-root `.env`;
- start Express on port `3000`;
- apply JSON body limit `50mb`;
- enable CORS for expected localhost origins;
- mount controllers;
- expose `/health`;
- manage diagnostic `boot-ok-version`;
- clean up `boot-ok-version` on handled shutdown.

Historically mounted routes:

```text
/configs
/astrolabio
/posizioni
/wifi
/time
/manual-update
```

The original baseline described `controllers/updater.controller.js` as unmounted and used `manual-updater.controller.js`. Subsequent remote-update integration is documented in [automatic updates](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md). Check actual mounts in `server.js`; controller presence alone does not establish an active API.

### Health and boot-ok

`/health` returns readiness, version, RPi/bundle environment and boot details. Raspberry Pi/bundle mode uses `/opt/vs-astrolabio/shared/boot-ok-version` as a diagnostic signal. The watchdog confirms the release through HTTP health checks, not this file.

## 4. Controllers

### `controllers/configs.controller.js`

Manages general settings, device information and e-paper configuration.

Dependencies:

```text
helpers/configs.helper.js
astrolabio-net
/proc/device-tree/model
/etc/astrolabio/network.conf
/sys/class/net/<iface>/address
```

Historical findings (verify against current source; some were addressed during consolidation):

- `POST /configs/eink/init` referenced an undefined `config` in the default creation branch;
- `einkConfigPresent` contains the e-paper object, not a boolean;
- validation is incomplete, e.g. `imgPaddingTopPx`;
- display identifiers are inconsistent.

### `controllers/astrolabio.controller.js`

HTTP bridge to current-sky, syzygy and user-chart calculations. Rendering-loop modes do not rely solely on this route: `routines/astrolabio.js` reads persistent settings directly.

### `controllers/posizioni.controller.js`

Location search and coordinates used by device configuration. Location affects timezone, longitude, latitude and therefore astrological calculations/rendering.

### `controllers/wifi.controller.js`

Network management. Production delegates to privileged host helpers; development may use mocks. Administrative operations: AP/client status, scan, connect, forget client, hotspot password and factory reset.

### `controllers/time.controller.js`

```text
GET  /time/now
GET  /time/status
POST /time/manual
POST /time/auto
POST /time/save-rtc
```

Provider: `system` when host scripts are available; `mock` in development/Windows. Historical Linux fallback to `mock` when a helper was absent could conceal incomplete provisioning. Check the current fail-closed production behavior and diagnose the `provider` field. Manual inputs are normalized to UTC ISO at second precision.

### `controllers/manual-updater.controller.js`

Unprivileged update protocol: info, upload, validation, installation request and status polling. Actual installation runs through privileged host `vs-updater.service`.

## 5. Application persistence

Helper: `backend/helpers/configs.helper.js`.

Persistent directory: `~/.vs-astrolabio/`.

```text
grafico     -> grafico.config.json
settaggi    -> settaggi.config.json
temaUtente  -> temaUtente.config.json
eink        -> e-ink.config.json
```

Defaults: `backend/db/<file>.example`.

Original behavior: missing file copied from `.example`, empty object `{}` returned as `null`, invalid JSON raised an exception, `writeFileSync` wrote directly to final file, unknown type returned `null`. Subsequent consolidation introduced atomic writes and recovery; see [technical overview](README.md). Verify current behavior and tests before changes.

### Graph registry mismatch

Registry declares:

```text
settaggi-custom-ore-planetarie
settaggi-custom-orologio-portali
settaggi-custom-ore-angeliche
```

These keys are absent from `CONFIG_MAP` and no corresponding source files were identified. `getCustomConfig()` therefore returns `null` for those modes. Rendering may still work because Portal Clock has internal defaults and Angelic Clock can use general location, but the declared custom-persistence contract is not complete.

## 6. Rendering loop

Entry point: `backend/routines/astrolabio.js`.

```mermaid
flowchart LR
    CFG[config JSON] --> LOOP[astrolabio.js]
    LOOP --> REG[registry.js]
    REG --> MOD[renderer module]
    MOD --> OUT[PNG/BMP]
    OUT -->|changed != false| SEND[sendToDisplay]
    SEND --> EINK[e-ink]
```

Settings read each iteration: `eink`, `grafico`, `settaggi`, `temaUtente`.

Registry: `routines/grafici/registry.js`. Register new modes here, but this is not a complete plugin system: renderer functions are explicitly imported and selected by `astrolabio.js`.

Renderer modules:

```text
astro-legacy
portal-clock
angelic-clock
```

Unknown mode falls back to `orologio`.

### Error boundary

Historically these reads occurred before the rendering/display `try`:

```js
getConfig('eink')
getConfig('grafico')
getConfig('settaggi')
```

The wait calculation also used `GRAFICO_CONFIG.interval_sec` outside the `try`. Renderer and `sendToDisplay` errors were logged and retried next iteration, but unrecoverable corrupt/missing JSON could terminate the process and invalid `grafico.interval_sec` could cause unreliable behavior. Consolidation moved critical reads into the recovery boundary and validated intervals; verify current tests rather than assuming all errors are recoverable.

## 7. Specialized renderers

### `render-astro-legacy.js`

Consumes historical modes: clock, natal chart + transits, transits + syzygy, planetary hours. It is most coupled to legacy rendering and should progressively separate calculation → layout → rasterization.

### `render-portal-clock.js`

Combines local time, hour portals, optional second portals, date portals, date numerology, Sun and Moon, lunar phase, planetary hour, day planet, year planet/cycle and planetary-hour dial.

Location and timezone precedence: custom configuration, general configuration, then `Europe/Rome` timezone fallback. Missing latitude/longitude produce explicit errors.

Significant defaults:

```text
hourFormat: 24
persistence: last
includeSeconds: false
datePortalsEnabled: true
```

### `render-angelic-clock.js`

Uses the same astrological adapter as Portal Clock and constructs at least `planetaryClock`, the angel of the day from solar longitude, and the archangel of the hour from the planetary-hour planet. Timezone/coordinates fall back to general location when no custom configuration exists.

## 8. Browser/headless rendering

```text
routines/render/browser-image-renderer.js
routines/render/render-utils.js
routines/render/templates/
```

Specialized templates:

```text
portal-clock-minimal.html
angelic-clock-minimal.html
```

The release includes a Playwright browser. The build has depended on the build-machine cache/version; reproducibility requires resolving this. `exports/` outputs are runtime/development artifacts, not source data.

## 9. E-paper drivers

```text
backend/scripts/e-ink-updater/
├── 6p-7_8p/
└── 13.3p/
```

Runtime: `6p` → `epd6`; `7.8p` → `epd7_8`; `13.3p` → `python .../13.3p/invia-immagine.py`.

HTTP validation historically used `13p3` while other layers used `13.3p`; build used `7_8p` where runtime used `7.8p`. Do not add aliases: use a shared canonical enum with legacy conversion at boundaries.

Historically `sendToDisplay()` constructed shell command strings; consolidation moved toward `execFile` with separate arguments. Keep configuration and paths tightly controlled.

## 10. Host scripts

### Core Astrolabio — `backend/scripts/astrolabio/`

Installers/generators for device init, backend/UI/loop systemd services and display clearing.

### Button and safe shutdown — `backend/scripts/button/`

`device-button.sh`, button service, `astrolabio-safe-shutdown.sh`, `vs-loop-prestart` and ready LED. These participate in the physical lifecycle, not only the UI.

### Wi-Fi — `backend/scripts/wifi/`

`astrolabio-net.sh`, `ap-up.sh`, `sta-up.sh`, `rollback-ap.sh`, `forget-client.sh`, `factory-reset.sh`, bootstrap, network configuration/state and hotspot service. NetworkManager and persistent host state manage networking.

### RTC — `backend/scripts/rtc/`

```text
astrolabio-time-status.sh
astrolabio-set-time.sh
astrolabio-set-time-auto.sh
astrolabio-save-system-to-rtc.sh
astrolabio-sync-system-to-rtc.sh
```

Includes the associated systemd service generator. Installed backend helpers live under `/usr/local/bin`; editing Git sources does not update installed devices.

### Updater — `backend/scripts/updater/`

`vs-updater.sh`, `vs-updater` wrapper, `vs-updater.service.sh` generator, `vs-bootguard.sh`, `vs-watchdog.sh` and watchdog generator. These form the trusted release base and must change only with explicit host migration strategy.

## 11. Angular frontend

Entry routing: `frontend/src/app/app.routes.ts`.

| Route | Component / area | Backend |
|---|---|---|
| `/` | dashboard | configs/astrolabio |
| `/wifi` | Wi-Fi | `/wifi` |
| `/manual-update`, `/update` | updater | manual/remote update APIs |
| `/rtc`, `/time` | time UI | `/time` |
| `/portali` | portal meanings | frontend data/query string |
| `/device-config` | device/e-paper | `/configs` |

Wildcard returns to dashboard.

### Time UI

`astrolabio-time.service.ts` calls `GET /time/now` once, compares `serverUnixMs` with `Date.now()`, stores the offset and advances the local clock each second.

```text
< 5 s   = synced
< 60 s  = drift
>= 60 s = error
```

This is a coarse consistency check, not metrology: HTTP latency is included, and the system timestamp is quantized to seconds. The comparison display uses `Europe/Rome`; do not confuse this with the configured astrological location timezone.

## 12. User booklet

Historical `libretto/` contains HTML, CSS, images and JSON for user material/layout; it is not currently included. The booklet explains the product, `docs/astrolabio/` explains the system and code verifies actual behavior. Update user material only after confirming features are available on distributed devices.

## 13. Legacy or ambiguous areas

Historical examples: `controllers/_old_wifi.controller.js`, previously unmounted `controllers/updater.controller.js`, `routines/_old_astrolabio.js`, PM2 `ecosystem.config.js` versus documented systemd runtime, tracked `exports/` output, older operational assets, and `.service.sh` installers/generators rather than pure unit files. Verify build, installer and field-release references before removing historical material.

## 14. Adding a new graphical mode

1. Define the mode's data contract.
2. Add renderer in `routines/grafici/modules/`.
3. Register it in `registry.js`.
4. Add selection to `getRenderer()` or refactor to executable registry.
5. Define defaults and actual persistent configuration.
6. Add UI if needed.
7. Implement `changed` to avoid unnecessary refresh.
8. Test without RPi.
9. Test target e-paper format.
10. Include assets/templates in release.
11. Verify rollback.

Do not declare registry `customConfig` without adding matching persistence to helper/schema.

## 15. Adding a host change

Changes to `/usr/local/bin`, `/usr/local/lib`, systemd, sudoers, networking, RTC or boot/shutdown are not ordinary backend changes.

Until updater v2 exists: document source vs installed copy, inventory affected devices, prepare controlled bootstrap and do not assume application bundle updates host.

Target:

```text
applicationVersion
hostSchemaVersion
signed host migrations
```

## 16. First files to inspect for bugs

### UI/API

```text
backend/server.js
backend/controllers/<area>.controller.js
frontend/src/app/app.routes.ts
frontend/src/app/services/
```

### Configuration

```text
backend/helpers/configs.helper.js
backend/db/*.example
```

### Display/render

```text
backend/routines/astrolabio.js
backend/routines/grafici/registry.js
backend/routines/grafici/modules/
backend/routines/render/
backend/scripts/e-ink-updater/
```

### Boot/device

```text
backend/scripts/astrolabio/
backend/scripts/button/
```

### Wi-Fi

```text
backend/controllers/wifi.controller.js
backend/scripts/wifi/
```

### RTC

```text
backend/controllers/time.controller.js
backend/scripts/rtc/
```

### Update/recovery

```text
backend/controllers/manual-updater.controller.js
backend/controllers/updater.controller.js
backend/scripts/updater/
backend/scripts/crea-bundle-rpi.sh
```

See [automatic updates and legacy compatibility](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md).
