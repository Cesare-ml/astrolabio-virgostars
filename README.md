# Astrolabio VirgoStars

**A physical astrological instrument powered by Raspberry Pi and e-paper.**

Astrolabio brings astrological charts and the changing sky into everyday life through a dedicated, low-power display. This repository brings together the software, hardware documentation and tools needed to build, maintain and customize the device.

[Discover Astrolabio on VirgoStars](https://virgostars.it/astrolabi)

## Project status

| Component | Status |
| --- | --- |
| Angular interface and Node.js/Express backend | Source code available |
| Astrological rendering, device configuration, RTC, Wi-Fi and updates | Source code available; standalone build validation ongoing |
| E-paper drivers (6", 7.8", 13.3") | Driver sources available; native dependencies and hardware compatibility still being verified |
| 3D-printable STL models | Pending upload |
| Preconfigured 32 GB Raspberry Pi system image | Exists; public download pending |
| Project-wide software and hardware licensing | Under review |

## Build your own Astrolabio

The goal is to make it possible to assemble an Astrolabio independently using accessible hardware, printable mechanical parts and a preconfigured operating system.

### 3D-printable parts

The STL files for the enclosure and mechanical components have not yet been uploaded. They will be organized in [hardware/stl/](hardware/stl/README.md), with assembly instructions, compatible hardware revisions and a bill of materials.

### Raspberry Pi system image (32 GB)

A complete 32 GB system image of a Raspberry Pi configured for production use already exists. It is not yet available for public download: we are evaluating the best reliable, free hosting option for distributing such a large file.

The aim is to offer a ready-to-flash microSD image, so users can install the system without manually configuring every dependency and service. The intended distribution format is a Raspberry Pi disk image (`.img` or compressed `.img.xz`), rather than a PC installer ISO. Before public distribution, the image must be checked for private data and credentials, redistribution rights, first-boot behavior and hardware compatibility. Download links, checksums and supported configurations will be provided here once available.

See the [bootable image guide](docs/BOOTABLE_IMAGE.md) and [image distribution notes](images/README.md).

## Software development

The standalone Angular workspace and Express backend are available in this repository. During development, the chart renderer currently requires a sibling checkout of [astrological-charts](https://github.com/Cesare-ml/astrological-charts):

```text
workspace/
  astrolabio-virgostars/
  astrological-charts/
```

Run the structural preflight from the project root:

```bash
node scripts/preflight-standalone.mjs --strict-charts
```

The project provides `npm run build`, `npm run test:frontend`, and backend `npm run test:safety`. Dependency pinning, the root lockfile and clean-checkout build validation are still in progress. A source commit is not evidence of a tested device release.

## Repository structure

- `frontend/` — Angular user interface
- `backend/` — Express API, astrological rendering, Raspberry Pi drivers, device services and tests
- `public/` — static resources
- `hardware/` — mechanical designs, assembly and bill of materials
- `images/` — system-image distribution and checksum information
- `scripts/` — development, validation and packaging utilities
- `docs/` — architecture, development and release documentation

## Related resources

- [Hardware and assembly](hardware/README.md)
- [Architecture and testing](docs/astrolabio/README.md)
- [Development and build readiness](docs/MIGRATION.md)
- [Astrological module integrations](docs/MODULE_INTEGRATIONS.md)
- [Device update feed](https://github.com/Cesare-ml/astrolabio-virgostars-updates) — separate from full system images

## Contributions and licensing

Contributions, bug reports and hardware feedback are welcome through GitHub Issues and pull requests. The project is publicly available and intended for open-source distribution; the project-wide license and hardware-design licensing are still being finalized. Third-party notices and redistribution conditions must be respected. See [release readiness](docs/OPEN_SOURCE_READINESS.md) and [third-party notices](docs/THIRD_PARTY_NOTICES.md).

The current device software baseline is 1.0.26. Do not publish an OTA update to the stable channel before software tests, hardware validation, compatibility with existing devices and rollback checks are complete. Build and release testing are performed in a controlled local environment.
