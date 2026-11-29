# Astrolabio host and release scripts

Last revised: **August 11, 2026**

This directory contains scripts with very different responsibilities. Some build the application release; others install or generate privileged Raspberry Pi files. The distinction is critical for Astrolabio devices already in the field.

## Fundamental rule

A file here may exist in three forms:

```text
1. Git source
   backend/scripts/...

2. Copy included in release
   /opt/vs-astrolabio/releases/<version>/...

3. Copy installed on host
   /usr/local/bin
   /usr/local/lib/astrolabio
   /etc/systemd/system
   /etc/sudoers.d
   /etc/astrolabio
```

The normal v1 updater primarily replaces layer **2**. Do not assume that it automatically updates layer **3**.

See [code map](../../docs/astrolabio/CODE_MAP.md) and [automatic updates and legacy compatibility](../../docs/astrolabio/AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md). Further device-lifecycle, recovery and RTC design documents are not currently included in this repository.

## Directory map

```text
scripts/
├── astrolabio/        # core provisioning, systemd backend/UI/loop/device init
├── button/            # button, safe shutdown, prestart and ready LED
├── e-ink-updater/     # display drivers/binaries/scripts
├── rtc/               # time/RTC helpers and sync service
├── updater/           # updater, bootguard, watchdog
├── wifi/              # NetworkManager AP/client, astrolabio-net, network recovery
├── old/               # historical, not runtime authority
├── old-to-install-in-rpi/ # historical/transitional, not runtime authority
├── crea-bundle-rpi.sh # release build
└── installa-bundle.sh # manual installation through updater protocol
```

Historical directories are listed for context; check actual checkout contents.

## `astrolabio/`

Installers/generators for the main device runtime, including device initialization and systemd units. Changing a `.service.sh` here does not change an installed unit until a host migration/procedure is rerun.

## `button/`

Physical responsibilities:

- button;
- safe shutdown;
- preparation before the loop;
- ready LED signal.

These scripts are part of the hardware lifecycle. Do not treat them as optional utilities during boot/shutdown changes.

## `e-ink-updater/`

Drivers and tools for the panels.

Current inconsistent naming:

```text
6p
7_8p / 7.8p
13.3p / 13p3
```

Do not add aliases. Normalize the display identifier end-to-end first.

Historical 13.3p configuration included a tracked `.env` requiring review/remediation; do not add real secrets.

## `rtc/`

See [rtc/README.md](rtc/README.md).

Helpers are installed in `/usr/local/bin` and used by backend `time.controller.js`. Do not address RTC accuracy with unmeasured fixed offsets. Measurement and distribution to existing devices require a verified host-update strategy.

## `updater/`

Trusted base of the update protocol:

```text
vs-updater.sh
vs-bootguard.sh
vs-watchdog.sh
```

The actual privileged copies live on the host. Moving to updater v2 requires an explicit bootstrap for v1 devices; adding a new script to a release is insufficient.

Do not grant arbitrary root capabilities to the application payload before releases are signed.

## `wifi/`

Network/AP/client management and recovery through NetworkManager. Networking is part of product support: preserve the ability to return to a reachable hotspot. Files under `/etc/astrolabio` and `/var/lib/astrolabio` are host state and must not be deleted during ordinary application updates.

## `crea-bundle-rpi.sh`

The identified operational build path for Astrolabio packages includes:

- backend;
- precompiled frontend;
- Node ARM64;
- Playwright Firefox;
- drivers;
- start scripts;
- Caddyfile;
- manifest and checksum.

Historically, `backend/package.json` referenced `scripts/compile-rpi.sh` when that file was absent. Verify the current script and correct any mismatch before standardizing a CI pipeline.

## `installa-bundle.sh`

Manual shell route that validates the package and starts the privileged updater service. It must not implement model/version semantics different from the web controller: remaining display normalization differences need to be eliminated.

## `old*` directories

`old/` and `old-to-install-in-rpi/` refer to historical/transitional material.

Do not:

- copy historical material into new procedures without verification;
- use it as the source of truth because it "looks more complete";
- delete it before checking references from older installers/devices.

Target: move historical material to an explicitly archival form after inventory.

## When a change is an application change

Examples:

```text
Express controller
renderer
Angular
asset/template
JS calculation
```

If everything executed lives under the `current` release, normal OTA can distribute it.

## When a change is a host change

Examples:

```text
/usr/local/bin helper
systemd unit
sudoers
NetworkManager provisioning
RTC service
boot/shutdown
trusted updater
```

Always ask:

1. How is it installed on a new device?
2. How is it updated on a device already delivered?
3. What is the minimum host version?
4. Is it idempotent?
5. What happens if power is lost halfway through?
6. Is rollback/forward recovery available?
7. Is the package authenticated before root execution?

## Operational rules

- Do not blindly run provisioning scripts on a customer device.
- Back up host files that will be replaced.
- Do not expand sudoers for convenience.
- Do not track passwords, tokens, QR data or operational `.env` files.
- Prefer idempotent installers.
- Separate unit files from the commands that install them.
- Add self-tests after each host change.
- Verify on a non-critical device before rollout.
- Update `docs/astrolabio/` with each host lifecycle change.
