# Astrolabio — RTC and time management

Last revised: **August 11, 2026**

This directory contains the **host helper sources** used by Astrolabio to read/set the system clock, NTP and RTC.

See [configuration](../../../docs/astrolabio/CONFIGURATION.md). The dedicated historical RTC correction and operations documents are not currently included in this checkout.

## Key point: source and installed copies are different

These files are Git sources:

```text
backend/scripts/rtc/
```

On the Raspberry Pi, the backend uses copies installed under:

```text
/usr/local/bin/
```

and host units/configuration under `/etc`.

Normal v1 application OTA replaces `/opt/vs-astrolabio/current` but **does not automatically update** these host copies. Editing a script here does not fix devices already delivered. The planned evolution uses `hostSchemaVersion` and signed host migrations.

## Time model

Astrolabio uses:

1. **Linux system clock** — time used by the runtime;
2. **Raspberry Pi 5 hardware RTC** — continuity while the device is powered off/offline;
3. **NTP** — online correction;
4. **Manual setting** — user-controlled fallback.

Offline conceptual flow:

```text
RTC -> system clock -> Astrolabio calculations/rendering
```

Online conceptual flow:

```text
RTC -> system clock
NTP -> system clock
system clock -> RTC according to policy
```

### What RTC alone does NOT guarantee

An RTC battery does not imply perfect sub-second accuracy or no drift over time.

Distinct issues include:

- second phase/quantization during reading and writing;
- possible `system -> RTC` writes at uncontrolled times;
- application truncation;
- physical oscillator drift over hours/days.

Do not apply fixed offsets such as `+0.5s` without hardware measurements.

## Source scripts

### `astrolabio-time-status.sh`

Reads time status and emits `key=value` pairs consumed by `time.controller.js`.

Expected installed copy:

```text
/usr/local/bin/astrolabio-time-status
```

Fields used by the backend include:

```text
system_utc_iso
system_unix_ms
timezone
ntp
ntp_synced
rtc_device
rtc_raw
```

### Current precision limitation

`system_unix_ms` is constructed from Unix seconds multiplied by `1000`; it does not contain actual millisecond measurements. This script is insufficient for diagnosing sub-second RTC offsets.

### `astrolabio-set-time.sh`

Installed copy:

```text
/usr/local/bin/astrolabio-set-time
```

Logical usage:

```bash
sudo astrolabio-set-time "2026-08-11T14:30:00Z"
```

The current chain normalizes input to second precision.

Expected actions:

1. disable NTP;
2. set system clock;
3. write system clock to RTC.

This changes the authoritative time source; do not invoke it automatically to "correct" a small unmeasured drift.

### `astrolabio-set-time-auto.sh`

Installed copy:

```text
/usr/local/bin/astrolabio-set-time-auto
```

Re-enables NTP through `timedatectl`. Enabling NTP does not imply immediate synchronization: check `NTPSynchronized`/API status separately.

### `astrolabio-save-system-to-rtc.sh`

Installed copy:

```text
/usr/local/bin/astrolabio-save-system-to-rtc
```

Writes system → RTC, typically through:

```bash
hwclock --systohc
```

This is explicit. Avoid repeated use without a policy, because writes at arbitrary phases of the second are one area requiring measurement.

### `astrolabio-sync-system-to-rtc.sh`

Helper intended to wait for valid NTP synchronization and then save the system clock to RTC. The general logic is correct, but actual timing behavior of `hwclock --systohc` and the RTC driver must be measured on hardware before introducing compensation.

### `astrolabio-sync-system-to-rtc.service.sh`

Not merely a static unit file: this is the source/installer that generates or installs the relevant systemd service. Changes therefore belong to the **host layer**, not just the application release.

## Implemented APIs

The backend actually exposes:

```text
GET  /time/now
GET  /time/status
POST /time/manual
POST /time/auto
POST /time/save-rtc
```

These are not merely proposed APIs.

Through Caddy on the device:

```text
/api/time/...
```

## Backend providers

`controllers/time.controller.js` uses two providers:

```text
system
mock
```

The historical behavior selected `system` when all required helpers existed and `mock` in explicit development, on Windows, or on Linux when a required helper was absent. Verify the current fail-closed production behavior rather than relying on the historical fallback.

### Mandatory Raspberry Pi diagnosis

```bash
curl -fsS http://127.0.0.1:3000/time/status | jq '.data.provider'
```

Expected output:

```text
"system"
```

If a real device returns `mock`, time provisioning is incorrect even if the API returns `ok: true`.

## Time UI

The `/rtc`/`/time` page:

- shows system/NTP/RTC status;
- can set UTC manually;
- can re-enable NTP;
- can save system → RTC;
- compares Astrolabio time with browser time.

Browser comparison:

1. calls `/time/now` once;
2. calculates an offset relative to `Date.now()`;
3. advances the clock locally.

Current UI thresholds:

```text
< 5 s   -> aligned
< 60 s  -> drift
>= 60 s -> error
```

This is coarse user diagnosis, not metrological measurement. Do not use it to validate corrections of hundreds of milliseconds.

## Host requirements

Hardware:

- Raspberry Pi 5;
- RTC battery connected to BAT connector.

Software:

- compatible Raspberry Pi OS;
- systemd;
- `timedatectl`;
- `hwclock` when required.

Checks:

```bash
which hwclock
ls -l /dev/rtc*
timedatectl
```

Where `hwclock` is unavailable, identify the correct package for the distribution before installing ad hoc packages.

## Privileges

The backend must not receive general root privileges. The current model uses `sudo -n` for specific helpers and restricted sudoers.

```text
UI -> unprivileged Express -> allowlisted helper -> minimal root operation
```

Do not expand sudoers to quickly resolve provisioning issues.

## Correct plan for the observed RTC issue

Before a definitive fix:

1. use a development device, not a customer device;
2. measure realtime and monotonic clocks at high resolution;
3. trace RTC reads/writes;
4. perform at least ~30 controlled offline reboots;
5. test power cycles;
6. test online NTP;
7. measure drift over hours/days;
8. distinguish phase error from physical drift.

Only then define an acceptance threshold and technical solution.

## Distributing corrections to existing devices

Two possible levels:

### Application phase

If runtime user `vs` can read `/dev/rtc0`, evaluate application-level measurement/correction distributable through current OTA, without immediately changing the system clock.

### Definitive host phase

After updater v2 bootstrap, install a versioned host service managing:

- offline boot;
- NTP;
- RTC;
- source quality;
- phase/drift calibration;
- diagnostics;
- RTC write policy.

Target data:

```text
timeSource
timeQuality
estimatedErrorMs
rtcDriftPpm
lastRtcCalibrationAt
```

## Change rules

- Do not promise unmeasured precision.
- Do not assume `hwclock --systohc` is neutral relative to second phase.
- Do not confuse updating sources with updating installed devices.
- Do not treat production mock fallback as healthy.
- Do not expand sudo privileges.
- Do not log sensitive data.
- Test offline, online, reboot and power cycles.
- Coordinate all host changes with the `hostSchemaVersion` strategy.
