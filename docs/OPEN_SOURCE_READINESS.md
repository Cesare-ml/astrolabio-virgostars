# Open-source readiness — 15 November 2026

**Status: source repository public; release, licensing and OTA validation still pending.**

The standalone Astrolabio source is available on the main branch. Open-source distribution is the goal, but no project-wide license is approved yet. Legacy `backend/package.json` metadata does not certify all source and binary rights.

## Work completed
- Imported **30** text-only driver files: 6"/7.8" C, headers, Makefile and 13.3" Python.
- Added vendor attribution inventory at `docs/THIRD_PARTY_NOTICES.md`.
- Hardened the importer to skip secrets, generated/native binaries, private imagery, font files and data stores by default. A later explicit approved asset import is required.
- Added an offline driver inventory checker (`npm run check:drivers`) and import exclusion regression cases.

## Hard gates still open
1. Scan **all commit history, branches and tags** for secrets and confidential material. Rotate compromised credentials. `.gitignore` alone does not sanitize history.
2. Audit ownership and per-file licensing of Waveshare and STMicro source, application code, fonts, image assets and all dependencies including `swisseph`. Choose compatible main LICENSE only after this review.
3. Produce and verify root lockfile, install Angular dependencies and replace `../astrological-charts` sibling checkout with a pinned, rights-cleared standalone dependency; integrate approved `astrological-assets`.
4. Remove the obsolete `../../../shared` dependency in `backend/routines/build-angular-lib.js`; restore runtime templates and approved render assets.
5. Build 6"/7.8" native drivers on target Raspberry Pi. For 13.3", resolve and audit vendor `.so` native dependencies; do not copy binaries blindly from the historical repo.
6. Run tests and build from an independent clean checkout: `npm run preflight:opensource`, `node --test tests/driver-sources.test.mjs`, `npm --prefix backend ci`, `npm --prefix backend run test:safety`, `npm ci`, `npm run build`. None of these has been attested in this change.
7. Perform hardware canary and oldest-field → bridge update/rollback checks on each screen family: display, Wi-Fi, RTC, button, boot and recovery.
8. Scan actual tarballs, package manifests, license bundles and binaries; never distribute secrets or user data.

## Operational boundaries
- Do not modify devices already in the field, the stable update feed or existing production installations until equivalence and rollback are verified.
- Keep device state under `~/.vs-astrolabio/` and `/opt/vs-astrolabio/shared/` intact.
- No GitHub Actions. Build, test and package locally with recorded evidence.
- Public source availability does NOT approve an OTA release or safe host/systemd changes.

## SD images and mechanical parts

The owner already has a 32 GB image of a Raspberry Pi configured for production use. Public downloads are not yet available: a reliable free hosting option is being evaluated. The following gates still apply to the copy intended for redistribution.

Before publishing an `.img.xz`, scan the entire filesystem, not just the repository: SSH host keys, machine-id, Wi-Fi settings, history, tokens, user archives, cloud credentials, logs, caches and OTA tokens must not be shared. Build the image in a clean environment and test a first-boot process that generates unique values. Verify local Caddy/API access and system-script privileges; perform real hardware tests for each display and at least one minimum-capacity microSD card. See [BOOTABLE_IMAGE.md](BOOTABLE_IMAGE.md).

Mechanical parts belong in `hardware/stl/` (currently no STL files): check intellectual property, the specific CAD license and power/electronics compatibility before publication. Future astrological dependencies are tracked in [MODULE_INTEGRATIONS.md](MODULE_INTEGRATIONS.md).
