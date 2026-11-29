# Astrolabio VirgoStars

Last revised: **August 11, 2026** (technical baseline)

Canonical technical documentation for the Astrolabio subsystem.

Astrolabio is already a standalone product that can be sold without AI. The current phase is:

```text
consolidation
→ update capability for delivered devices
→ bug fixes
→ hardware QA
→ sustainable production
→ useful settings
```

Permanent principle:

> A release is not ready until there is a verified upgrade path for the oldest Astrolabio still supported.

## Documentation

| Document | Purpose |
|---|---|
| [AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md](AUTOMATIC_UPDATE_AND_LEGACY_COMPATIBILITY.md) | Remote feed, application bridge, oldest field baseline and future compatibility |
| [TESTING_AND_ACCEPTANCE.md](TESTING_AND_ACCEPTANCE.md) | Software/hardware QA and per-unit acceptance |
| [CODE_MAP.md](CODE_MAP.md) | Code and runtime boundaries |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Device architecture |
| [CONFIGURATION.md](CONFIGURATION.md) | Configuration and persistence |
| [Standalone development and release readiness](../MIGRATION.md) | Build and release gates |

Additional historical bridge-candidate, roadmap, known-issues, production, pricing (899/999), device-lifecycle, API, rendering, recovery, RTC test-log, operations, display-matrix, field-support and host-migration documents are not currently included in this checkout. Future product integration and evolution remain outside the critical path.

## Baseline

`backend/package.json` deliberately remains:

```text
version = 1.0.26
channel = stable
```

Do not increment it merely because changes have been merged. **Bridge Candidate 1.0.27** becomes an actual version only after build and hardware E2E verification.

## Consolidation status in source

### Persistence and runtime

- atomic JSON writes;
- last-known-good `.bak` backup;
- recovery from corrupt configuration;
- configurations read within the loop's recovery boundary;
- validated refresh interval;
- actual loop heartbeat;
- `GET /health/loop`;
- e-paper driver execution through `execFile` without shell interpolation.

### Device/configuration

- e-paper first-init fix;
- display-alias normalization at principal boundaries;
- valid zero coordinates;
- cleaned-up location search;
- corrected E/W labels;
- fail-closed time provider in production when host provisioning is incomplete;
- development proxy aligned with port `3000`.

### Update

- remote `/update`;
- `/manual-update` fallback;
- feed checks from UI;
- device download with resume/progress/cancel;
- outer package and inner payload validation;
- model/version/minimum-version compatibility;
- shell installer compatible with 7.8-inch aliases;
- build wrapper compatible with `current`;
- feed/CDN preparation script.

### Feed

The public metadata repository uses:

```text
astrolabio-updates.virgostars.it
```

The old mocks were removed and the documented public-channel baseline is deliberately:

```text
stable/6p/latest.json   → latest: null
stable/7.8p/latest.json → latest: null
```

No user should see an update until a real, tested release exists. Verify the live feed before making release claims.

## Renderer heartbeat

The loop writes sanitized technical status to:

```text
~/.vs-astrolabio/runtime/loop-health.json
```

It contains only technical metadata such as:

```text
lastSuccessAt
lastFailureAt
lastDisplayUpdateAt
mode
display
intervalSec
lastError (technical)
```

It contains no chart, coordinates or astrological content.

Endpoint:

```text
GET /health/loop
```

- `200` → recent successful result;
- `503` → missing/stale heartbeat or failure more recent than success.

Ordinary `/health` **does not depend** on the loop, preserving compatibility with updater v1, which checks backend/UI before starting `vs-loop`.

## The legacy problem has two separate parts

### Application bridge

Bring existing Astrolabio devices to a release containing:

```text
remote update
robust persistence
heartbeat
application bug fixes
```

Older units may require a final manual/assisted update.

### Host bootstrap

OTA v1 does not automatically replace:

```text
/usr/local/bin
/usr/local/lib/astrolabio
/etc/systemd/system
/etc/sudoers.d
/etc/astrolabio
```

Future RTC/network/systemd/host-updater fixes will require release signing, `hostSchemaVersion`, a migration runner and legacy bootstrap.

## Next actual gate

The repository alone cannot complete these steps:

```text
1. inventory versions/status of delivered devices
2. complete RTC tests
3. npm run test:safety
4. frontend production build
5. 6-inch candidate build
6. 7.8-inch candidate build
7. artifact on CDN + LAB feed
8. E2E on 6-inch Astrolabio
9. E2E on 7.8-inch Astrolabio
10. oldest-field → bridge
```

## Test status

Tests exist for update packages/compatibility, persistence/recovery and loop heartbeat.

```bash
cd backend
npm run test:safety
```

Historical GitHub Actions runners were blocked by account billing/spending limits; this is not an application-test failure. Use controlled local testing.

## Operational principle

```text
merged
≠ packaged
≠ hardware-tested
≠ published
≠ installed on field
```

The bridge is complete only when at least one representative field baseline has been upgraded and acquired the new remote update path without losing configurations or functionality.
