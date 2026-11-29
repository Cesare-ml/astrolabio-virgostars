# Preconfigured microSD images

Do not upload `.iso`, `.img`, `.img.xz` images or raw SD copies into the Git repository: they are large, difficult to review and may contain personal data. Use **GitHub Releases** (or a public archive with direct downloads and checksums) only after release review.

- Technical guide: [docs/BOOTABLE_IMAGE.md](../docs/BOOTABLE_IMAGE.md)
- Local metadata/checksum generator: `node scripts/create-image-release-metadata.mjs --help`
- Recommended format: `astrolabio-virgostars-<version>-rpi5-<display>.img.xz` for variants that have actually been tested.
- Accompanying assets: `SHA256SUMS`, `image-manifest.json`, release notes, licenses/attribution and first-boot instructions.

**A 32 GB image of a Raspberry Pi configured for production use already exists.** It has not yet been published: we are evaluating the best free hosting option for downloads. Security, licensing, first-boot and compatibility checks for public redistribution still need to be documented. Do not associate a generated image with older OTA updates (`astrolabio-virgostars-updates`): a full SD image has a separate release lifecycle from application updates.

## Large image distribution with R2

See the [Git LFS and R2 guide](../docs/LARGE_FILES_DISTRIBUTION.md) and the Windows script `scripts/upload-image-r2.ps1`. No bucket or domain has been created automatically; the script defaults to a dry run, and actual uploads require explicit selection of a private bucket.
