# Standalone Astrolabio: gradual integration of VirgoStars modules

## Objective

Astrolabio VirgoStars is an **offline-first** appliance: the core must boot, calculate and render charts, store charts locally and control the display without relying on a website or cloud login. The interfaces of the four independent projects will be versioned and gradually integrated. **Independent operation of this source tree has not yet been demonstrated by build/hardware QA.**

| Independent module | Repository | Required role | Current dependency to replace |
| --- | --- | --- | --- |
| Assets | [astrological-assets](https://github.com/Cesare-ml/astrological-assets) | Symbols, textures, fonts and an asset manifest with approved licenses | Copies in `backend/node-cache`, `views/assets`, `public` |
| Ephemeris | [VirgoStars-Ephemeris](https://github.com/Cesare-ml/VirgoStars-Ephemeris) | Deterministic offline astronomical computation, with Node/Rust WASM or N-API verified on ARM64 | Backend `swisseph` and legacy Swiss functions |
| Charts | [astrological-charts](https://github.com/Cesare-ml/astrological-charts) | Graphical/UI and headless e-paper renderer | TypeScript alias `../astrological-charts/src/public-api.ts` and `../../../shared` in the build script |
| Functions | [astrological-functions](https://github.com/Cesare-ml/astrological-functions) | Pure astrological calculations: houses, aspects, dignities, planetary hours, synodic cycles and other supported results | Duplicate functions in `backend/services/astrology`, helpers and frontend |

The intended separation: `ephemeris` returns **astronomical positions and velocities**, `functions` implements **astrological rules**, `charts` renders **data models**, and `assets` supplies **reviewed resources**. Astrolabio coordinates these four modules and the hardware drivers.

## Integration order

1. **Stabilize the existing implementation:** offline tests, independent build, lockfile, development dependency resolution and shared fixtures. Define expected legacy behavior before replacing algorithms.
2. **Assets:** verified manifest, optimized e-paper subset and offline fallbacks. Do not include images or fonts with unverified redistribution rights.
3. **Charts:** pinned dependency/version, compatible frontend/backend API and headless adapter. Test rendering for 6/7.8/13.3-inch displays without changing device APIs.
4. **Ephemeris + Functions:** map all APIs actually called by the backend and UI; create adapters matching legacy names and result shapes, fixtures covering dates/coordinates/time zones, and numerical comparisons within declared tolerances. Verify that Node ARM64 and WASM work offline.
5. Once equivalence is proven, remove Swiss imports and `swisseph` from dependencies and **regenerate the lockfile and SBOM**; verify the full bundle and absence of Swiss material. Removing a dependency name from `package.json` is not the same as removing it from the product.
6. Reproducible build and Raspberry Pi image with **pinned versions** for all components; canary and regression tests with users who have no cloud account.

## Interfaces to define in a versioned contract

- `AstroInput`: precise UTC date/time, location and latitude/longitude, time zone and options.
- `EphemerisOutput`: body, longitude/latitude, velocity, explicit reference frame and time references.
- `AstrologicalChartData`: natal chart/transits, houses, aspects, configuration and variants.
- `AssetManifest`: identifier/version/checksum, per-asset license, DPI/size and fallback.
- `DeviceCapabilities`: Raspberry Pi, display, driver, format/resolution, RTC, refresh modes.

Do not treat proposed APIs as already implemented. Define contracts only against verified public functions of the independent projects.

## Licensing and distribution

“Completely free” means **no unauthorized proprietary dependencies**, reproducible builds, **compatible and respected** open-source licenses, notices/source code where required, and firmware drivers redistributable under their respective terms. Free software *still has licenses*; Swiss Ephemeris, native libraries, fonts and assets require separate rights review. The prepared image is a **complete OS derivative**: it also includes licenses and notices for Raspberry Pi OS, Debian, browsers, libraries and firmware.

The VirgoStars cloud bridge must remain optional and separate from offline access, with explicit consent for chart synchronization.
