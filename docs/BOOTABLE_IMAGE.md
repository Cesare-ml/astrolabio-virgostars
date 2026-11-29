# Distributing Astrolabio VirgoStars as a bootable microSD image

**Status:** a 32 GB image of a Raspberry Pi configured for production use exists, as confirmed by the owner. It is not yet publicly available: reliable free hosting is being evaluated. Redistribution and hardware compatibility checks for the specific image still need to be documented.

## .img.xz, not ISO

Raspberry Pi images are normally distributed as full disk images (`.img`), compressed as `.img.xz` for download. ISO is the usual PC installer format and is not the preferred format for a Raspberry Pi microSD. Users can choose **Use Custom** in [Raspberry Pi Imager](https://www.raspberrypi.com/software/), select the SD card and write the image. **Writing the image erases all data on the selected card.**

## Building a maintainable image

**Preferred:** reproducible build from an official 64-bit Raspberry Pi OS image using [rpi-image-gen](https://github.com/raspberrypi/rpi-image-gen), or an equivalent local pipeline in an isolated Linux environment. Do not publish a clone of a work or customer microSD.

1. Pin the variant: Raspberry Pi (currently primarily Pi 5), display revision (6p/7.8p/13.3p), Raspberry Pi OS, kernel version, base checksum, software commit/tag, dependencies and driver versions.
2. Prepare the root filesystem offline or on a controlled build machine: OS, hardware drivers, native dependencies, compiled Angular UI, server, renderer, headless browser, Caddy, NetworkManager, RTC, systemd and **non-personal defaults**. Do not copy the manufacturer's real credentials or databases.
3. Integrate an **idempotent first-boot setup**: user/password creation or secure local access, new per-device SSH host keys if enabled, unique machine-id, unique network parameters, clean hotspot state, guided display initialization, user-provided timezone/location and filesystem expansion where supported.
4. Avoid shared users with default passwords, preloaded tokens, manufacturer SSIDs/passwords, signing keys and personal logs. Validate the local HTTP API surface (currently not authenticated by Caddy) before connecting to an untrusted network.
5. Enable only necessary host services; verify separate configuration persistence. Test reboot, offline operation, network changes, correct panel VCOM, RTC, AP fallback, button, update and rollback.
6. Generate the finalized image in a clean build environment with verified partition table and boot setup. Check that it fits the **actual minimum capacity** of the specified microSD cards (cards with the same nominal capacity may differ in sector count), and test on an SD card **different** from the development card.
7. Scan for secrets and personal data **inside the image filesystem and its build layers**; produce SBOM, licenses/notices and formal approval. Remove any dependency incompatible with the chosen license, including Swiss Ephemeris if only the project's own ephemeris library is intended.
8. Compress, calculate checksums, publish a preliminary release **only after** the gates, then test installation from the download on the same hardware variant.

Example compression of an **already created, sanitized and tested image file** on Linux (does not read or modify physical cards):

```bash
xz -T0 -9 -k astrolabio-virgostars-rpi5-6p.img
```

This operation does not create the operating system or certify bootability. To generate metadata from a project checkout:

```bash
node scripts/create-image-release-metadata.mjs \
  --image /path/astrolabio-virgostars-rpi5-6p.img.xz \
  --model rpi5 \
  --display 6p \
  --version 0.0.0-candidate \
  --commit FULL_GIT_COMMIT_SHA \
  --out /path/metadata-output
```

The script generates `SHA256SUMS` and `image-manifest.json` marked **candidate/unverified**; it does not scan the image contents, publish or flash anything. Do not publish until build, license scan and QA are documented.

## What users download and do

1. Choose hardware and print compatible STL files from `hardware/stl/`. Assemble according to `hardware/assembly/`.
2. Download the `.img.xz` file, `SHA256SUMS` and variant notes from the **Release**. Verify the download's SHA-256.
3. Open Raspberry Pi Imager, choose the model, then **Use Custom**, and select the compatible image. Choose the correct microSD card and confirm the destructive write.
4. Insert the microSD in the Raspberry Pi, connect the display and power supply, boot and complete initial setup **without shared credentials**.
5. Verify UI, time, location, e-paper configuration and offline boot. A functional image must have safe defaults but requires display-specific settings, timezone and location.

## Hosting options

No service has been definitively selected. The aim is free downloads even for a large file; evaluate compressed size, storage costs and bandwidth before choosing.

- **GitHub Releases**, when each asset is smaller than **2 GiB** (GitHub limit checked November 15, 2026), with checksums and notes. Code and STL files may remain on the same tag. Do not confuse OS releases with the OTA feed.
- If the archive exceeds the limit, use object storage/CDN with a direct download URL, SHA-256 integrity and transparent version information, or another hosting service suitable for large assets.
- A **V4 JSON repository for Raspberry Pi Imager 2** could later provide devices, compatibility, URLs, sizes, SHA-256 and an `init_format` matching the *actual* first boot. Do not claim compatibility or cloud-init support before implementation and testing.

## Planned compatibility — pending verification

| Variant | Driver source available | Image published for variant | Documented testing |
| --- | --- | --- | --- |
| Pi 5 + 6p display | IT8951 C sources | No | Pending |
| Pi 5 + 7.8p display | IT8951 C sources | No | Pending |
| Pi 5 + 13.3p display | Python sources; native libraries not reviewed | No | Pending |

Do not extend compatibility to other Pi models, displays or SD sizes without real tests. Standalone Astrolabio must work without a VirgoStars account or cloud network for charts/calculations; future cloud features will be **optional**.
