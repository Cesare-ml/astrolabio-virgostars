# Astrolabio — automatic updates and legacy compatibility

Last revised: **August 11, 2026**

## Fundamental rule

Design every release with already delivered Astrolabio devices in mind. A release is not ready until a verified path brings the oldest still-supported device to the new version without full reinstallation or, except for hardware failure, physical return of the Raspberry Pi.

> What is the upgrade path for the oldest Astrolabio still in the field?

## UX decision

Ordinary users should not have to download a file on a computer/phone and upload it to Astrolabio.

Target:

```text
Astrolabio online
→ automatic check
→ update available
→ release notes
→ Download
→ verify
→ Install
→ reboot
→ health/rollback
```

Silent installation is not needed for current consolidation. The device checks and can download autonomously, but the user decides when to install. Manual upload remains a support/recovery fallback.

## Implementation status in source

The remote path is no longer a dormant proposal. The following endpoints are connected:

```text
GET  /update/info
POST /update/download/start
GET  /update/download/status
POST /update/download/cancel
POST /update/install
GET  /update/install/status
```

Frontend:

```text
/update        -> remote UpdateComponent
/manual-update -> fallback ManualUpdateComponent
```

The topbar checks on UI opening and every 24 hours. An unreachable feed does not block the device or falsely report "System up to date."

### Deployment status

These changes are in source, **not declared installed on delivered Astrolabio devices**. The application baseline remains `1.0.26` until a later release is built, tested on hardware and published.

## Package contract correction

Current release format:

```text
outer package .tar.gz
├── update-manifest.json
└── payload.tar.gz
    ├── bundle/
    ├── ui/
    ├── node-arm64/
    ├── start.sh
    ├── start-server.sh
    └── Caddyfile
```

The old remote controller downloaded the outer package correctly but attempted to pass it directly to `vs-updater`, which expects the inner payload. This was corrected through `services/update-package.service.js`.

The remote path now:

1. verifies outer package SHA-256 against the feed;
2. reads `update-manifest.json`;
3. verifies version, model and `minSupportedVersion`;
4. extracts only `payload.tar.gz`;
5. verifies payload SHA-256 and size;
6. writes `update-request.json` with the inner payload path;
7. only then starts `vs-updater.service`.

Manual updater remains separate and available as fallback.

## Robust downloading

Supports progress, speed/ETA in UI, `.part` downloads, HTTP Range resume, cancellation and final SHA-256 verification.

### Server ignores Range

If a `.part` exists but the server responds `200` instead of `206`, restart from zero rather than appending the entire file to the partial file.

### File flush

Rename `.part → .tar.gz` only after output stream `finish`, not simply after the HTTP response ends.

## Actual feed

Public repository: [astrolabio-virgostars-updates](https://github.com/Cesare-ml/astrolabio-virgostars-updates), with CNAME:

```text
astrolabio-updates.virgostars.it
```

Canonical paths:

```text
stable/6p/latest.json
stable/7.8p/latest.json
```

### Safe feed baseline

Previous stable metadata pointed to a mock `1.1.0` test artifact. It was disabled and the documented feed baseline is:

```json
{
  "latest": null
}
```

until a real verified release is published. The obsolete mock artifact was removed, preventing a false update from appearing on `1.0.26`. Verify live feed state before publishing.

## Metadata and artifact separation

Target:

```text
astrolabio-updates.virgostars.it
└── small/static latest.json files

cdn.virgostars.it/astrolabio/releases
└── actual .tar.gz packages
```

Packages may be large because they include Node, headless browser, backend, UI and dependencies. The metadata repository is not the primary artifact storage.

```text
scripts/prepara-feed-aggiornamenti.sh
npm run prepare:update-feed
```

These convert builder metadata into a tree ready for feed/CDN publication. The script **prepares**, not publishes; deployment and storage credentials remain separate responsibilities.

## Mandatory publication order

Never update `latest.json` before the actual package is available and verified.

```text
build
→ local validation
→ CDN artifact upload
→ URL/hash verification
→ laboratory-device installation
→ reboot/health/rollback
→ latest.json publication
```

This prevents devices from discovering releases that are not downloadable/tested.

## latest = next compatible update

`latest` need not mean the numerically highest version.

```text
1.0.x field
→ bridge 1.1.x
→ new infrastructure
→ 2.x
```

An old device may need a bridge release before meeting current prerequisites. Retain bridges and artifacts while supported devices may need them.

## Oldest supported field baseline

Maintain a concrete baseline for the oldest supported device:

```text
applicationVersion
host state / provisioning generation
hardware revision
display
sanitized configuration fixtures
installed host updater
```

Permanent gate:

```text
oldest supported field baseline
→ next compatible update(s)
→ current candidate
```

This must be part of release engineering, not an occasional check.

## Delivered devices: two distinct problems

### 1. Application bridge

A new application release can bring remote `/update`, automatic page, feed checks, direct download, outer/inner validation and application fixes to legacy devices.

Devices without the new code may require **one final manual/assisted update** to reach the bridge. Subsequent purely application updates must no longer require manual upload.

### 2. Host bootstrap

v1 OTA does not automatically update:

```text
/usr/local/bin
/usr/local/lib/astrolabio
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Deep RTC/network/systemd/updater fixes require `hostSchemaVersion + Host Migrations`, including signed migrations and a one-time host bootstrap to make legacy v1 devices fully migratable.

## Compatibility invariants

Every update must preserve:

- `~/.vs-astrolabio`;
- e-paper configuration;
- user chart;
- location and settings;
- network/identity unless explicitly migrated;
- application rollback capability;
- upgrade path for all supported revisions.

A new feature is not complete if it works only on units manufactured after its introduction.

## Automated tests introduced

`node:test` package-contract tests:

```text
backend/tests/update-package.service.test.js
```

They cover at least valid package, `7_8p ↔ 7.8p` normalization, rejection of wrong model and rejection of releases requiring a bridge version.

Historically, `.github/workflows/astrolabio-update-safety-checks.yml` was blocked by an account billing/spending limit; the job did not start, which is not a test failure. Package and persistence tests were also verified outside Actions in the historical environment. The current standalone checkout still requires fresh controlled local build and testing; do not assume historical results establish its readiness.

## First bridge release acceptance gate

Before publishing a real `latest`:

- [ ] Astrolabio frontend builds;
- [ ] backend syntax/safety tests pass;
- [ ] real 6-inch package built;
- [ ] real 7.8-inch package built;
- [ ] feed generated with canonical model;
- [ ] artifact uploaded to CDN;
- [ ] remote SHA-256 verified;
- [ ] feed initially private or on test channel;
- [ ] manual installation on laboratory device succeeds;
- [ ] remote check detects release correctly;
- [ ] interrupted/resumed download tested;
- [ ] remote installation succeeds;
- [ ] reboot completed;
- [ ] backend/UI/loop verified;
- [ ] configurations preserved;
- [ ] rollback tested;
- [ ] stable feed published only at end;
- [ ] at least one real field baseline upgraded to candidate.

## Concrete next steps

```text
1. inventory actual versions of delivered devices
2. close application P0/P1 bugs
3. produce bridge candidate without premature version bump
4. build/test on laboratory Astrolabio
5. configure/publish CDN artifacts
6. remote end-to-end test
7. publish stable bridge
8. upgrade legacy devices
9. introduce release signing
10. bootstrap Host Migrations v2
```

Automatic updates have higher product priority than features unnecessary for consolidation.
