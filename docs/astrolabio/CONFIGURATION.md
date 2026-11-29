# Astrolabio configuration

Last revised: **August 11, 2026** (historical technical baseline)

## General principle

User-editable settings must survive release switching and live outside `/opt/vs-astrolabio/current`.

The helper uses `~/.vs-astrolabio/`; on a standard device running as user `vs`, this is `/home/vs/.vs-astrolabio/`. Source: `backend/helpers/configs.helper.js`.

## Persistent application files

| Logical type | Persistent file | Versioned default |
|---|---|---|
| `settaggi` | `settaggi.config.json` | `db/settaggi.config.json.example` |
| `grafico` | `grafico.config.json` | `db/grafico.config.json.example` |
| `temaUtente` | `temaUtente.config.json` | `db/temaUtente.config.json.example` |
| `eink` | `e-ink.config.json` | `db/e-ink.config.json.example` |

These are the four entries in `CONFIG_MAP`. Missing files are initialized from matching `.example` files; an empty JSON object `{}` is interpreted as absent configuration and returned as `null`.

## Helper semantics and failure modes

### Reading

```text
resolve path
  ↓
initialize from .example if missing
  ↓
readFileSync
  ↓
JSON.parse
```

Invalid or truncated JSON throws on parsing. Historically the loop read `eink`, `grafico` and `settaggi` before its main `try`, allowing corrupted configuration to terminate `vs-loop` rather than fail one iteration. Subsequent consolidation introduced recovery boundaries; verify current behavior.

### Writing

Historically `updateConfig()` used:

```text
fs.writeFileSync(finalFile, JSON.stringify(...))
```

without a temporary file, atomic rename, previous copy, explicit `fsync`, schema version or centralized validation. This was vulnerable to power loss during writes. Atomic writes and last-known-good recovery were subsequently introduced; see [technical overview](README.md).

### Recommended target

```text
validate
  ↓
serialize
  ↓
write <file>.tmp
  ↓
fsync when required
  ↓
atomic rename
  ↓
retain optional last-known-good
```

Each configuration should have `schemaVersion` and idempotent migrations.

## General configuration

Overlapping backend surfaces:

```text
GET/POST /configs
POST     /astrolabio/config
```

Both can update `settaggi`, `grafico` and `temaUtente`. `POST /configs` historically lacked complete structural validation before writes.

When adding a property coordinate:

1. `.example`;
2. configuration schema/version;
3. backend validation;
4. frontend models/interfaces;
5. UI;
6. calculation/render consumer;
7. migration of existing devices;
8. rollback/fallback for old releases.

## Location and timezone

Recent renderers normally read location from:

```text
settaggi.modalita_adesso_posizione.citta
```

Relevant fields: `tz`, `lng`, `lat`.

Portal Clock and Angelic Clock precedence:

```text
custom config
  ↓
general location
  ↓
Europe/Rome for timezone only
```

Longitude and latitude have no safe geographic fallback: missing values cause renderer errors. Timezone, longitude and latitude form one geographic context; do not change one without checking consistency.

## Custom dial configuration

Registry declares:

```text
settaggi-custom-ore-planetarie
settaggi-custom-orologio-portali
settaggi-custom-ore-angeliche
```

The helper's `CONFIG_MAP` does not contain these keys. `routines/astrolabio.js` calls:

```text
getConfigSafe(entry.customConfig, null)
```

For an unmapped type, `getConfig()` returns `null`. Therefore the loop does not load actual persistent custom configuration for those three modes.

Portal Clock works through internal defaults/general location; Angelic Clock uses general location. A `customConfig` registry string does not establish user-configurable persistence.

Target options:

1. extend `CONFIG_MAP` with dedicated files/schemas;
2. introduce one versioned `modes.config.json` with namespaces per mode.

The second reduces file proliferation and simplifies migrations.

## Chart configuration

Fields directly consumed by the loop include `modalita` and `interval_sec`.

### `modalita`

Resolved in `GRAPH_REGISTRY`; unknown modes fall back to `orologio`.

### `interval_sec`

Historically multiplied directly by `1000` without visible normalization. Consolidation introduced validation; verify the current implementation.

Target:

```text
finite number
minimum > 0
reasonable maximum
defined fallback
```

Renderers that know the next useful event should preferably support `nextRefreshAt` or a semantically calculated interval.

## User chart

`temaUtente.config.json` is optional. An empty `{}` is returned as `null`.

The chart may contain private astrological data:

- do not log it in full;
- do not include it in issues/chats unnecessarily;
- encrypt backups transferred off device;
- never include it in release artifacts.

Future VirgoStars cloud integration must define consent, ownership and explicit synchronization. Do not automatically upload local charts.

## E-paper configuration

| Field | Expected type | Meaning |
|---|---|---|
| `display` | string | panel model |
| `b/n` | boolean | black/white mode |
| `VCOM_display` | number | VCOM, validated between `-5` and `0` |
| `imgPaddingLeftPx` | number | horizontal offset |
| `imgPaddingTopPx` | number | vertical offset |
| `imgScale` | number | scale |
| `imgRotateDeg` | number | rotation |

Endpoints:

```text
GET  /configs/eink
POST /configs/eink/init
POST /configs/eink
```

### Historical initialization bug

When configuration was absent, the controller created:

```js
let einkConfig = { ...DEFAULT_EINK_CONFIG }
```

but called:

```js
updateConfig('eink', config)
```

with undefined `config`. This could break first boot. A fix was introduced during consolidation; verify current code.

### Controller default

```text
display: null
b/n: true
VCOM_display: null
imgPaddingLeftPx: 118
imgPaddingTopPx: 0
imgScale: 1
imgRotateDeg: -90
```

Null display/VCOM mean this is not immediately valid hardware configuration even after the bug fix: explicit initialization/calibration is required.

### Incomplete validation

The historical validator checked `display`, `b/n`, `VCOM_display`, `imgPaddingLeftPx`, `imgScale`, `imgRotateDeg`, but not `imgPaddingTopPx`, and lacked practical padding/scale/rotation bounds. Target: shared schema with consistent ranges and extreme-value tests.

### Display naming inconsistency

Historically observed:

```text
controller: 6p, 7.8p, 13p3
runtime:    6p, 7.8p, 13.3p
build:      6p, 7_8p
```

Use a canonical enum across configuration, frontend, backend, build, manifest, updater and driver; convert legacy aliases at boundaries only.

## Device information

`GET /configs/device-info` collects device ID through `sudo astrolabio-net show-device-id`, hardware model from `/proc/device-tree/model`, interface MAC from `/etc/astrolabio/network.conf` (fallback `wlan0`), and e-paper configuration.

Historically `einkConfigPresent` contained the object rather than a boolean.

Target API:

```json
{
  "einkConfigPresent": true,
  "einkConfig": {}
}
```

Alternatively rename the current field. MAC and device ID are operational identifiers; do not publish unnecessarily.

## Clone-safe identity

Device initialization uses MAC to detect image cloning. If persistent state belongs to another MAC, it may delete client connection and stored passwords, remove e-paper configuration, restore AP and regenerate/align device ID.

This destructive behavior is intentional: a clone must become a new device. For disaster recovery, do not blindly copy all `/var/lib/astrolabio` from different hardware without checking this behavior.

## Host network configuration

```text
/etc/astrolabio/network.conf
/var/lib/astrolabio/network-state.env
/var/lib/astrolabio/client-password
```

Managed through `astrolabio-net` and `backend/scripts/wifi/`.

Operations: status, hotspot credentials, scan, connect, forget client, set hotspot password, network factory reset. These files live outside the application release and belong to the host lifecycle. Development/Windows may use mocks.

## Time and RTC

`time.controller.js` looks for:

```text
/usr/local/bin/astrolabio-time-status
/usr/local/bin/astrolabio-set-time
/usr/local/bin/astrolabio-set-time-auto
/usr/local/bin/astrolabio-save-system-to-rtc
```

Additional host scripts synchronize system → RTC after NTP.

### Provider

Historical selection: `mock` for ASTROLABIO_IS_DEV, Windows or missing host helpers; `system` when all required helpers exist. Missing-helper mock fallback can conceal broken provisioning on real devices; verify the current production fail-closed behavior.

Mandatory diagnostic:

```text
GET /time/status
provider === system
```

### Precision

Current path normalizes to seconds and the status script constructs `system_unix_ms` from Unix seconds. Do not use these fields for sub-second measurements. See [RTC guide](../../backend/scripts/rtc/README.md).

## Relevant environment variables

| Variable | Purpose |
|---|---|
| `RPI_MODE=true` | Raspberry Pi behavior and physical display output |
| `IS_BUNDLE_PROD=true` | installed bundle/release runtime |
| `ASTROLABIO_IS_DEV=true` | forces mock providers in compatible areas |
| `BUNDLE_DIR` | alternative updater/version-detection path |
| `WAYLAND_DISPLAY` | graphical process Wayland display |
| `XDG_RUNTIME_DIR` | graphical-session runtime directory |
| `LIBGL_ALWAYS_SOFTWARE=1` | software rendering in compatible configurations |

`server.js` loads root `.env` by resolving `../.env` from `backend/`. Never track operational values/secrets. Backend port `3000` is hardcoded; an `ASTROLABIO_PORT` variable is not applied.

## Frontend configuration

Angular uses environment files and `environment.apiAstrolabioUrl` as API base. Desired production configuration is same-origin `/api`, with Caddy forwarding to the local backend. Never embed secret tokens in Angular environments: they become browser-delivered JavaScript.

Historically the development proxy pointed to `localhost:8000` while backend used `3000`; consolidation aligned the proxy. Verify actual checkout before running.

## Time UI and comparison timezone

The time component uses:

```text
timeZone = Europe/Rome
locale = it-IT
```

for clock/browser comparison display. This is not the astrological location timezone in `settaggi`.

Time service samples `/time/now` once, calculates `serverUnixMs - Date.now()`, and advances the clock locally. The delta is a coarse consistency check, not continuous NTP/RTC monitoring.

## Minimum backup

Before intervention:

```bash
sudo tar -czf /tmp/vs-astrolabio-config-backup.tar.gz \
  /home/vs/.vs-astrolabio \
  /etc/astrolabio \
  /var/lib/astrolabio
```

For updater/host changes, also include required shared state:

```text
/opt/vs-astrolabio/shared
```

Backups may contain Wi-Fi credentials, personal chart, location/coordinates, device identifiers and display calibration. Encrypt, transfer securely and retain for the minimum necessary time.

## Target configuration architecture

```text
Typed config schemas
        ↓
SchemaVersion
        ↓
Migration runner
        ↓
Atomic persistence
        ↓
Last-known-good / recovery
        ↓
Application release compatibility
```

Host separately requires `hostSchemaVersion` and signed host migrations. Do not conflate user configuration and root provisioning under one schema notion.

## Checklist when adding configuration

- [ ] canonical name defined;
- [ ] schema and version;
- [ ] default;
- [ ] migration from existing configuration;
- [ ] backend validation;
- [ ] UI validation;
- [ ] atomic writes;
- [ ] missing-file behavior;
- [ ] corrupt JSON behavior;
- [ ] fallback compatible with earlier release;
- [ ] backup/restore;
- [ ] sensitive data classified;
- [ ] renderer/consumers tested;
- [ ] delivered devices considered.
