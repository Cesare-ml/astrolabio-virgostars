# STL files over 100 MB and 32 GB Raspberry Pi images

## Technical decision (November 15, 2026)

- **Ordinary Git:** code and documentation.
- **Git LFS:** all STL files in the repository via `.gitattributes`. Git LFS stores binaries as external objects with small Git pointers.
- **GitHub Releases:** ZIP packages of STL files per release (each asset <2 GiB), if LFS consumption should be reduced for users downloading only parts.
- **Cloudflare R2 (option under evaluation, not a final destination):** Raspberry Pi `.img.xz` images larger than 2 GiB, with **multipart upload** via `rclone`, SHA-256 checksum and a possible dedicated public domain.
- Never commit `.iso`, `.img` or `.img.xz` images or Cloudflare keys to Git.

## Unblocking STL files already visible in GitHub Desktop

Do not click **Commit anyway** in the "Files too large" dialog. Open the terminal from GitHub Desktop, fetch/pull the branch to receive `.gitattributes`, then:

```powershell
git lfs install
git add -A -- hardware/stl
git add --renormalize -- hardware/stl
git lfs ls-files
```

Make sure all 10 STL files appear in the LFS list before committing/pushing. If the local branch already contains unpublished commits, avoid forcing a pull before inspecting `git status` and the commit graph. Remote `.gitattributes` changes are already on `main`; the STL files remain on the owner's computer until pushed.

GitHub Free/Pro: 2 GB per LFS file and 10 GiB storage / 10 GiB bandwidth per month included (GitHub documentation checked November 15, 2026). Popular downloads can quickly exhaust bandwidth; consider publishing printable parts as ZIP packages through releases or R2.

## Where to host the 32 GB image

The owner already has a 32 GB image of a Raspberry Pi configured for production. Public downloads are pending selection of reliable free hosting. R2 is one option, but is not necessarily free for files of this size; the procedure below is an option, not an activated service.

A Raspberry Pi microSD image should be a **raw disk image** (`.img`), optionally compressed (`.img.xz`). Calling it an "ISO" does not make it bootable. A real PC installer `.iso` is not interchangeable with an SD image. Redistribution requires a sanitized image tested on Raspberry Pi, not a private copy of a used SD card.

1. Use **a private R2 staging bucket** dedicated to Astrolabio releases (choose a name, e.g. `astrolabio-private-staging` — not created by this commit). Do not use the website file directory or make staging public.
2. Install `rclone` on Windows. In Cloudflare create an R2 S3 token scoped to the appropriate bucket, then run `rclone config`: S3 storage, Cloudflare provider, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. Enter keys **only in the local configurator**.
3. From the repository, run the check without uploading:

```powershell
.\scripts\upload-image-r2.ps1 -ImagePath "D:\Release\astrolabio-rpi5-6p.img.xz" -RemoteBucket "r2:astrolabio-private-staging"
```

4. After checking the destination, add `-Upload` to upload **to the private bucket**. The script calculates SHA-256 and uses `rclone copyto` with 128 MiB multipart chunks; it does not publish or create a public URL by itself.
5. Create `image-manifest.json` and `SHA256SUMS` using `node scripts/create-image-release-metadata.mjs` (see `images/README.md`); the current manifest remains **candidate/unverified**. Check secrets/keys/SSIDs, ownership and licenses, first boot, root filesystem, local APIs and hardware tests. Verify integrity after download; multipart R2 ETags **are not SHA-256 hashes**.
6. After QA, publish only the approved image in **a public bucket separate from staging**, through Cloudflare R2 → Bucket → Settings → Custom Domains → Add. A hostname such as `downloads.virgostars.it` is **only a proposal**, not known to have been created or activated. Publish URL, tag, display compatibility, checksum and instructions (also through the Astrolabio page/README and a GitHub Release containing the link).
7. Users download `.img.xz` and write it using Raspberry Pi Imager → Use custom. Writing **erases the selected SD card**.

R2 uses multipart upload for objects over 5 GiB; the documented multipart object limit is approximately 5 TiB. Internet transfer has no standard egress fee, but storage/operations may still incur costs. The checked Standard rate is 10 GB-month free and then $0.015/GB-month (subject to current terms/pricing). An uncompressed 32 GB image stored for a full month would exceed the allowance by about 22 GB-month, costing about **$0.33/month** for storage alone, excluding taxes and other resources.

### Compression and actual size

A nominal 32 GB microSD does not imply a 32 GB file **after compression**. Prepare the filesystem by removing unnecessary data, clearing caches and zeroing free space **only in a build environment**, then compress an already cloneable/tested image:

```bash
xz -T0 -9 -k astrolabio-rpi5-6p.img
```

Do not compress or modify a production device directly. If the resulting `.img.xz` is smaller than 2 GiB, it can be distributed as a GitHub Release asset instead of R2. A 32 GB image written to microSD still requires a partition layout and sector count compatible with the receiving card's actual capacity; do not assume "32 GB = 32 GB" across manufacturers.

### Technical references
- https://docs.github.com/en/desktop/configuring-and-customizing-github-desktop/about-git-large-file-storage-and-github-desktop
- https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
- https://developers.cloudflare.com/r2/objects/upload-objects/
- https://developers.cloudflare.com/r2/examples/rclone/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
- https://developers.cloudflare.com/r2/pricing/
