# Astrolabio testing and acceptance criteria

Last revised: **August 11, 2026**

## Purpose

Astrolabio is a hardware/software product. Successful frontend and backend compilation is not sufficient to declare a release or physical unit ready for delivery.

This document defines four testing levels:

1. repeatable software tests without hardware;
2. bundle/release tests;
3. development/canary Raspberry Pi tests;
4. final acceptance of each physical unit.

The goal is to reduce display, RTC, Wi-Fi, persistent configuration and updater regressions that could leave remote devices unusable.

## Test the product, not just the Node process

Principal surfaces:

```text
local UI
local API
persistent configuration
astrological engine
renderer
headless browser
image file
e-paper panel
Wi-Fi / captive portal
RTC / NTP / system clock
button / LED
systemd
updater / rollback
filesystem / power loss
```

A release may work on one surface and fail on another.

## Level 1 — software tests without hardware

These tests must run on a development machine or controlled test environment.

### Configuration

Verify at least:

- missing file → initialization from `.example`;
- valid JSON;
- empty JSON;
- corrupt JSON;
- extra legacy properties;
- configuration from a previous release;
- simulated interrupted write;
- schema migration when introduced;
- preservation of absent/present `temaUtente`.

The historical `/configs/eink/init` bug demonstrates why first initialization needs a dedicated test.

### API

Test:

```text
GET /health
GET/POST /configs
GET /configs/device-info
GET/POST /configs/eink
POST /configs/eink/init
GET /astrolabio
POST /astrolabio/config
GET /posizioni/*
GET/POST /wifi/* in mock mode
GET/POST /time/* in mock mode
GET/POST /manual-update/* in development mode
```

For each endpoint check HTTP status, response shape, invalid body, missing input, sanitized errors and absence of passwords/tokens in logs.

### Renderer

Each renderer should be invocable through `render-once` or an equivalent test without an infinite loop.

Current modes:

- `orologio`;
- `radix+transiti`;
- `transiti+sizigia`;
- `ore-planetarie`;
- `orologio-portali`;
- `ore-angeliche`.

Minimum cases:

- valid location;
- missing location;
- timezone other than Europe/Rome;
- day change;
- northern/southern hemisphere;
- absent/present user chart when relevant;
- absent custom configuration;
- `changed=true`;
- `changed=false`;
- headless browser unavailable;
- unwritable output path.

### Portal Clock

At a fixed time input verify actual time, minute portal, second portal if enabled, date numerology, exclusion of zeros from the sum as implemented, lunar phase, Sun/Moon, planetary hour, day planet, year planet/cycle, timezone and coordinates.

Important boundary tests:

```text
xx:xx:59 -> next minute
23:59:59 -> next day
month end
year end
daylight-saving transition
```

### Angelic Clock

At a fixed astrological snapshot verify the angel derived from solar longitude, archangel derived from hour planet, planetary-hour sectors, labels and rotations, and stable output for identical input.

### Golden image tests

For visually complex dials, introduce intentional golden images clearly separated from runtime exports.

```text
source fixture != runtime output != approved golden
```

Each golden must specify renderer/version, size, location, UTC datetime, timezone, configuration, optional chart and image checksum.

## Level 2 — bundle tests

Test the package actually produced by `backend/scripts/crea-bundle-rpi.sh`, not just the working tree.

### Static verification

For each model:

- valid `update-manifest.json`;
- valid semver;
- correct model;
- consistent `minSupportedVersion`;
- correct SHA-256 and size;
- extractable `payload.tar.gz`;
- executable `start.sh` and `start-server.sh`;
- valid `Caddyfile`;
- UI present;
- `bundle/package.json` present;
- ARM64 Node present;
- Playwright browser present;
- required drivers present;
- no unexpected operational `.env`, token, password, private key or QR code in the payload.

### Mandatory secret scan

Scan the **final payload**, not just the working tree. Look for at least:

```text
.env
PRIVATE KEY
Bearer
Authorization
password=
wifi
ssid
sk-
github token patterns
JWT-like strings
```

Classify false positives; do not disable scanning indiscriminately.

### Bundle smoke test

Where possible run the extracted release with a temporary/test backend port, servable UI, simulated rendering without `RPI_MODE=true` and isolated temporary configuration.

## Level 3 — development / canary Raspberry Pi

Before rollout to customer units, every Astrolabio release must pass on at least one representative non-critical device.

### Boot

Verify:

- `astrolabio-device-init.service`;
- `vs-backend.service`;
- `vs-ui.service`;
- `vs-loop-prestart.service`;
- `vs-loop.service`;
- button service if applicable;
- no continuous restart loop;
- first frame reached;
- ready marker generated;
- LED changes from boot to ready.

### Backend/UI

```bash
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1/api/health
curl -I http://127.0.0.1/
```

Check that the reported version is expected.

### Persistent configuration

Compare checksums/semantics before and after update:

```text
/home/vs/.vs-astrolabio/settaggi.config.json
/home/vs/.vs-astrolabio/grafico.config.json
/home/vs/.vs-astrolabio/temaUtente.config.json
/home/vs/.vs-astrolabio/e-ink.config.json
```

Do not compare network secrets in public logs.

### Display

For each supported mode:

1. set controlled configuration;
2. wait for render;
3. verify output file;
4. verify physical refresh;
5. verify orientation and crop;
6. verify no unnecessary updates when `changed=false`;
7. observe ghosting/visual anomalies.

### Wi-Fi

Test AP boot, captive portal, scanning, client connection, reboot with saved network, Internet unavailable but LAN available, forget client, return to AP, button Wi-Fi toggle and physical Wi-Fi factory-reset sequence.

### Time provider

Production device must use:

```text
system
```

A Raspberry Pi reporting `mock` has a provisioning/host error, not a normal fallback.

Verify `/time/status`, RTC presence, consistent NTP enabled/synced state, manual time setting, RTC save, return to automatic mode, offline reboot and offline power cycle.

### Sub-second RTC

The UI is not a measurement instrument. Follow the measurement plan in the [RTC guide](../../backend/scripts/rtc/README.md). The historical dedicated RTC test log is not included in this checkout. Do not introduce fixed compensation based on one sample.

## Updater tests

The updater is safety-critical.

### Happy path

Verify:

1. upload;
2. validate;
3. install;
4. staging;
5. service stop;
6. `current` switch;
7. backend/UI health;
8. loop;
9. reboot;
10. watchdog;
11. commit `last_good_version`;
12. remove `pending_update`.

### Mandatory failure cases

Simulate:

- wrong SHA;
- invalid manifest;
- wrong model;
- version <= current;
- unmet `minSupportedVersion`;
- missing `start.sh`;
- invalid Caddyfile;
- new backend fails to start;
- new UI fails to start;
- insufficient disk space;
- update lock already held.

### Power-loss matrix

On a development device simulate power loss or controlled process termination at least:

```text
before staging
during extraction
before current switch
immediately after current switch
before pending_update
with pending_update present
before reboot
during first boot of new release
```

After each case the device must boot, be reachable, have a consistent `current`, retain a valid release and have no corrupted personal configuration.

## Host Migrations v2 tests

When implemented, host migrations require a separate suite.

For every migration:

- pristine host;
- already migrated host;
- double execution;
- manually modified target file;
- previous host version;
- power loss midway;
- rollback available/unavailable;
- failed signature verification;
- failed file checksum;
- validated permissions/sudoers;
- `systemd-analyze verify` on unit files;
- no changes to user data.

See the host migration requirements in [architecture](ARCHITECTURE.md) and [automatic updates](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md).

## Level 4 — final acceptance of each unit

Run this checklist **on the actual Astrolabio being physically delivered**, not an equivalent specimen.

### Identity and hardware

- [ ] device ID generated and recorded internally;
- [ ] hardware revision recorded;
- [ ] Raspberry Pi model verified;
- [ ] display model verified;
- [ ] VCOM verified;
- [ ] RTC battery present;
- [ ] button verified;
- [ ] LED verified;
- [ ] power supply verified;
- [ ] storage/free space verified.

### System

- [ ] clean boot without critical errors;
- [ ] all required services active;
- [ ] `provider=system` for time;
- [ ] `/health` 200;
- [ ] UI reachable;
- [ ] captive portal reachable in AP;
- [ ] device configuration readable;
- [ ] persistent JSON valid.

### Display

- [ ] correct first frame;
- [ ] correct orientation;
- [ ] correct padding;
- [ ] correct scale;
- [ ] no obvious panel defect;
- [ ] at least one render per sold/enabled mode;
- [ ] no abnormal continuous refresh.

### Time

- [ ] displayed local time consistent with configured location;
- [ ] browser comparison within product policy;
- [ ] RTC detected;
- [ ] offline reboot successful;
- [ ] test power-off and restart without substantial time loss;
- [ ] NTP synchronizes correctly where applicable;
- [ ] no mock provider.

### Networking

- [ ] AP generated;
- [ ] initial credential complies with policy;
- [ ] captive portal;
- [ ] network scanning;
- [ ] client connection;
- [ ] reboot and reconnection;
- [ ] AP recovery;
- [ ] no test credentials left unless intended.

### Button

- [ ] short click → shutdown;
- [ ] hold 5 s → Wi-Fi toggle;
- [ ] multi-click → Wi-Fi factory reset;
- [ ] input ignored during boot;
- [ ] consistent LED state.

### Update/recovery

- [ ] release/version recorded;
- [ ] valid `last_good_version`;
- [ ] update path verified on at least the same hardware revision;
- [ ] no residual `pending_update`;
- [ ] no abnormal `update.lock`;
- [ ] sufficient free space for future update.

### Delivery

- [ ] intended customer configuration present;
- [ ] test data removed;
- [ ] diagnostic logs contain no unnecessary secrets;
- [ ] user material matches version;
- [ ] QA date recorded;
- [ ] software version recorded;
- [ ] known limitations recorded internally.

## Release READY criterion

An Astrolabio release is `READY` only when:

```text
software checks PASS
bundle checks PASS
secret scan PASS
canary hardware PASS
render matrix PASS
time/RTC regression PASS
Wi-Fi regression PASS
button regression PASS
update happy path PASS
rollback PASS
power-loss minimum matrix PASS
known issues reviewed
release notes complete
```

For a confined low-risk change, some physical tests may be reduced, but the decision must be justified in the release record.

Changes to these components always require hardware QA:

```text
scripts/e-ink-updater
routines/astrolabio.js
headless/browser renderer
scripts/wifi
scripts/rtc
scripts/button
scripts/updater
systemd units
Caddyfile generation
config schema/display calibration
```

## Release record

Each release should produce a record such as:

```yaml
version: 1.x.y
commit: <sha>
builtAt: <utc>
builder: <ci-or-workstation-id>
models:
  - 6p
hostSchemaRequired: 1
canaryDeviceId: <internal-id>
hardwareRevision: ASTROLABIO-HW-R1
tests:
  software: pass
  bundle: pass
  display: pass
  rtc: pass
  wifi: pass
  button: pass
  update: pass
  rollback: pass
knownLimitations: []
approvedAt: <utc>
```

The record must not contain Wi-Fi passwords, customer birth charts or other unnecessary personal data.
