# Astrolabio architecture

Last revised: **August 11, 2026** (historical technical baseline)

## Subsystem objective

Astrolabio is a local appliance combining web UI, backend, astrological calculation, rendering, e-paper display, networking, RTC and update/recovery. It must remain usable and recoverable without Internet, after reboot, across releases, with existing persistent settings and when a new release fails health checks.

See [CODE_MAP.md](CODE_MAP.md) for the file-by-file map.

## 1. Four device layers

```mermaid
flowchart TB
    HW[Hardware: Raspberry Pi, RTC, e-ink, button/LED]
    HOST[Host: Raspberry Pi OS, NetworkManager, systemd, sudoers, /usr/local]
    APP[Application release: /opt/vs-astrolabio/releases/version]
    STATE[Persistent state: home vs, /etc/astrolabio, /var/lib/astrolabio, shared]
    HW --> HOST
    HOST --> APP
    HOST --> STATE
    APP --> STATE
```

### Hardware

- Raspberry Pi, particularly Pi 5 for its integrated RTC;
- e-paper panel and controller;
- RTC battery on the BAT connector;
- optional button/LED;
- power supply.

### Host

Responsibilities not confined to an application release:

```text
NetworkManager
systemd
/usr/local/bin helpers
/etc/systemd/system units
/etc/sudoers.d rules
/etc/astrolabio
/var/lib/astrolabio
```

### Application release

Versioned backend, UI, renderer, Node, browser and assets under `/opt/vs-astrolabio/releases/<version>`, with `/opt/vs-astrolabio/current` as a symlink to the active release.

### Persistent state

User/device configuration and recovery state must survive release switching.

## 2. Runtime topology

```mermaid
flowchart LR
    PHONE[Phone / PC] --> CADDY[Caddy :80]
    CADDY --> UI[Angular static UI]
    CADDY -->|handle_path /api/*| API[Express :3000]
    API --> CFG[~/.vs-astrolabio]
    API --> POS[db-posizioni]
    API --> NET[astrolabio-net / NetworkManager]
    API --> TIME[time helpers / RTC / NTP]
    API --> REQUEST[update request]
    PRE[vs-loop-prestart] --> LOOP[vs-loop]
    LOOP --> CFG
    LOOP --> REG[GRAPH_REGISTRY]
    REG --> RENDER[astro / portal / angelic renderer]
    RENDER --> BROWSER[Playwright/headless]
    BROWSER --> IMG[PNG/BMP]
    IMG --> DRIVER[e-ink driver]
    REQUEST --> UPD[vs-updater root]
    UPD --> REL[releases]
    REL --> CURRENT[current]
    CURRENT --> API
    CURRENT --> UI
    CURRENT --> LOOP
```

The HTTP backend and loop are deliberately separate. Slow rendering must not block the administration UI.

## 3. Angular frontend

Path: `frontend/`.

| Route | Function |
|---|---|
| `/` | dashboard |
| `/wifi` | network management |
| `/manual-update` | manual update |
| `/update` | update |
| `/rtc` | time/RTC management |
| `/time` | time alias |
| `/portali` | portal meanings |
| `/device-config` | device/e-paper configuration |

The wildcard redirects to the dashboard. Caddy serves the production build as a static SPA.

Frontend responsibilities:

- display state and configuration;
- never access filesystem/systemd directly;
- never embed administrative secrets in the bundle;
- distinguish user data, device state and diagnostic state;
- degrade intelligibly when a host helper is missing.

## 4. Caddy

Caddy listens on port `80` and provides:

1. Angular static-file serving;
2. reverse proxy from `/api/*` to `127.0.0.1:3000`, stripping the prefix;
3. captive-portal detection endpoints for mobile/desktop systems.

The Caddyfile is generated/included by the release build. Caddy does not currently add application-level API authentication. Local reachability is not authorization.

## 5. Express backend

Entry point: `backend/server.js`.

Documented characteristics: hardcoded port `3000`, JSON body up to `50mb`, CORS limited to configured localhost origins, local administration routes, `/health`, `boot-ok-version` in Raspberry Pi/bundle runtime and cleanup on handled SIGINT/SIGTERM.

Mounted controllers:

```text
configs.controller
astrolabio.controller
posizioni.controller
wifi.controller
time.controller
manual-updater.controller
```

The original baseline treated `updater.controller.js` as historical/unmounted; see the [remote update implementation](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md) for subsequent integration. Verify actual mounts in source.

## 6. Application configuration

Helper: `backend/helpers/configs.helper.js`. Persistence: `~/.vs-astrolabio/`.

Mapped types:

```text
settaggi
grafico
temaUtente
eink
```

The original architecture wrote unversioned configuration directly to final files. Configuration is runtime-critical, not merely a preference store: reads outside the rendering recovery boundary can stop the service on JSON corruption. Subsequent consolidation introduced atomic writes and recovery; see [technical overview](README.md). Target remains atomic persistence, schemaVersion, migrations and last-known-good state.

## 7. Registry and rendering

Loop: `backend/routines/astrolabio.js`. Registry: `backend/routines/grafici/registry.js`.

Renderer modules:

```text
astro-legacy
portal-clock
angelic-clock
```

Registered modes:

```text
orologio
radix+transiti
transiti+sizigia
ore-planetarie
orologio-portali
ore-angeliche
```

Unknown modes fall back to `orologio`.

### Registry not fully data-driven

The registry declares a `module` string, but `astrolabio.js` still contains an explicit switch mapping it to an imported function. Adding a module therefore also requires changing the selector.

### Incomplete custom configuration

Custom strings declared by the registry are absent from the persistence `CONFIG_MAP`. The per-mode configuration contract is not complete end-to-end.

## 8. Headless rendering

Portal Clock and Angelic Clock use dedicated HTML templates and a headless browser.

```text
routines/render/browser-image-renderer.js
routines/render/render-utils.js
routines/render/templates/
```

The release includes Playwright Firefox. The headless browser is a real runtime dependency and must be treated as a versioned artifact, not a build-machine detail.

## 9. E-paper display

```text
backend/scripts/e-ink-updater/
├── 6p-7_8p/
└── 13.3p/
```

Runtime: 6p → `epd6`; 7.8p → `epd7_8`; 13.3p → Python script.

Hardware support is not uniform and naming varies across configuration, controller, build and runtime. Target: one canonical `displayModelId` and an explicit capability matrix.

## 10. Time

```mermaid
flowchart LR
    RTC[Hardware RTC] --> SYS[System clock]
    NTP[NTP] --> SYS
    MAN[Manual UI] --> SYS
    SYS --> API[Time API]
    SYS --> CALC[Astrology/render]
    SYS --> RTC
```

Host helpers used by backend:

```text
astrolabio-time-status
astrolabio-set-time
astrolabio-set-time-auto
astrolabio-save-system-to-rtc
```

A separate service may synchronize system → RTC after NTP. These helpers live on the host; v1 application OTA does not automatically distribute corrections to them.

Historically `time.controller.js` could fall back to `mock` when helpers were missing. In production this must be a provisioning/health error. See the current fail-closed behavior and [RTC guide](../../backend/scripts/rtc/README.md).

The current time path essentially exposes whole seconds. Sub-second diagnosis needs different tools.

## 11. Networking

Host networking uses NetworkManager. Sources: `backend/scripts/wifi/`.

```text
/etc/astrolabio/network.conf
/var/lib/astrolabio/network-state.env
/var/lib/astrolabio/client-password
```

`astrolabio-net` is the privileged backend interface. Returning to AP is part of recovery and must remain possible when client connections fail.

## 12. Device identity and clone safety

`device-init.sh` derives identity from the configured MAC. When it detects a different MAC from persistent state, it may treat the device as a clone and:

- delete client connection;
- remove passwords;
- remove e-paper configuration;
- restore AP;
- regenerate/align identity.

This protects against accidental use of cloned identities/sensitive settings. Disaster recovery must account for backups not being fully portable across hardware.

## 13. Button, prestart and safe shutdown

Sources: `backend/scripts/button/`. Responsibilities: physical button, safe shutdown, `vs-loop-prestart` and ready LED. The physical lifecycle spans multiple services; the runbook cannot be limited to backend/UI/loop.

## 14. Systemd

| Service | Typical privilege | Responsibility |
|---|---|---|
| `astrolabio-device-init.service` | system | init/clone safety |
| `vs-backend.service` | `vs` | API |
| `vs-ui.service` | root/Caddy | UI/reverse proxy |
| `vs-loop-prestart.service` | system | display preparation |
| `vs-loop.service` | `vs` + sudo driver | render/e-paper |
| `vs-updater.service` | privileged | release installation |
| `vs-bootguard.service` | privileged | boot consistency |
| `vs-watchdog.service` | privileged | pending confirmation/rollback |

Additional service generators exist for button, LED, hotspot and RTC. Many `.service.sh` files generate units through `sudo tee` rather than being pure unit files, making host versioning and migration harder.

## 15. Device filesystem

```text
/opt/vs-astrolabio/
├── current -> releases/<version>
├── releases/
│   └── <version>/
│       ├── bundle/
│       ├── ui/
│       ├── node-arm64/
│       ├── start.sh
│       ├── start-server.sh
│       └── Caddyfile
├── staging/
├── uploads/
├── manual-update/
├── shared/
│   ├── update-request.json
│   ├── update-status.json
│   ├── update.lock
│   ├── install-session.json
│   ├── uploaded-packages.json
│   ├── last-install-upload.json
│   ├── last_good_version
│   ├── pending_update
│   └── boot-ok-version
└── logs/
```

Other important state:

```text
/home/vs/.vs-astrolabio
/etc/astrolabio
/var/lib/astrolabio
```

## 16. Update architecture

```mermaid
flowchart LR
    PKG[update package] --> VALID[manifest/model/version/SHA]
    VALID --> STAGE[staging]
    STAGE --> REL[releases/version]
    REL --> SWITCH[atomic current switch]
    SWITCH --> HC[backend + UI health]
    HC -->|fail| RB1[immediate rollback]
    HC -->|ok| REBOOT[reboot]
    REBOOT --> WD[watchdog]
    WD -->|stable| GOOD[last_good]
    WD -->|fail| RB2[rollback]
```

The protocol protects the application release. The trusted updater is an installed host copy; the application payload does not automatically update:

```text
/usr/local/bin
/usr/local/lib
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Target: `applicationVersion`, `hostSchemaVersion`, signed host migrations.

## 17. Responsibility boundaries

- **Angular:** requests operations, never directly accesses root/filesystem/systemd.
- **Express:** validates and orchestrates; should not contain arbitrary shell policy.
- **Host helpers:** perform the minimum authorized privileged operation.
- **Rendering loop:** produces the dial and drives display; cannot assume Internet.
- **Updater:** switches releases atomically and preserves recovery; must not become an unauthenticated root executor.
- **Persistent state:** remains external to releases and requires its own migrations/backups.

## 18. Target architecture

### Unified device health

Future health should distinguish application, host, network, time, display, storage and update.

### Renderer contract

```text
calculation snapshot
  ↓
typed view model
  ↓
renderer
  ↓
artifact
  ↓
display driver
```

### Configuration contract

```text
schemaVersion
validation
migration
atomic write
last-known-good
```

### Host contract

```text
hostSchemaVersion
signed migrations
migration journal
self-test
recovery
```

### Security contract

```text
local pairing/auth
signed release
least-privilege sudo
secret-free artifacts
no direct Internet exposure
```

These contracts support the evolution of dials and future VirgoStars integrations without making field devices fragile to maintain.
