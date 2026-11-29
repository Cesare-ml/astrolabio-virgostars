# Standalone development and release readiness

## Current source status

The Astrolabio source tree includes the Angular frontend, Express API, astrological rendering, safety tests, device services, packaging scripts and e-paper driver sources. The Raspberry Pi builder expects the frontend output in `backend/../dist/astrolabio-frontend/browser`. Native dependencies, static assets and clean-checkout build validation remain open.

The device software baseline is 1.0.26. No new OTA release is implied by the availability of this source.

## Local development

Clone this repository and [astrological-charts](https://github.com/Cesare-ml/astrological-charts) as sibling directories. The current TypeScript path uses `../astrological-charts/src/public-api.ts`; a pinned dependency is planned.

```bash
git clone https://github.com/Cesare-ml/astrolabio-virgostars.git
git clone https://github.com/Cesare-ml/astrological-charts.git
cd astrolabio-virgostars
node scripts/preflight-standalone.mjs --strict-charts
```

## Remaining work

1. Resolve and pin the chart and asset dependencies; generate a verified root lockfile.
2. Validate Angular compilation, frontend tests and backend safety tests on a clean checkout.
3. Resolve native e-paper dependencies and verify the renderer and bundles for each supported display.
4. Review third-party licenses and scan release artifacts for secrets.
5. Upload the STL models and document their hardware compatibility.
6. Prepare the existing 32 GB production-configured Raspberry Pi image for safe redistribution, including first-boot checks, and identify a reliable free hosting option.
7. Validate hardware behavior, existing-device update compatibility and rollback before publishing OTA updates.

## Verification commands

- `npm run preflight:standalone` — structural checks only.
- `npm run check:drivers` — driver inventory.
- `npm run preflight:opensource` — offline release-readiness checks.
- `npm --prefix backend ci` and `npm --prefix backend run test:safety`.
- `npm run build` and `npm run test:frontend` after dependency resolution.

These commands describe the validation process, not completed test results. Use controlled local builds and hardware testing rather than GitHub Actions.

See [release readiness](OPEN_SOURCE_READINESS.md), [module integrations](MODULE_INTEGRATIONS.md), and [bootable image distribution](BOOTABLE_IMAGE.md).
