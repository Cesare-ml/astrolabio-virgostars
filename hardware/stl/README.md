# STL — printable Astrolabio parts

**Directory ready: no STL files have been uploaded yet.** Use **Add file → Upload files** on GitHub for appropriately sized files in this directory on the correct branch, or use `git add hardware/stl/`.

## Organizing revisions

- `rpi5-6p/v1/` — example name, *only* when a tested model exists for this hardware.
- `rpi5-7_8p/v1/` — possible separate family.
- `rpi5-13_3p/v1/` — possible separate family.

None of these families is declared compatible until its files are uploaded and tested. Add a `README.md` for each set with supported hardware, actual dimensions, BOM, number of parts, material, layer height, supports, infill, orientation, scaling if applicable and fit tests. Prefer filenames such as `front-cover.stl`, `back-cover.stl`, `stand.stl` and `button.stl` *only if those files actually exist*.

**Do not combine STL files for incompatible variants** or modify a `v1` already used by users: create `v2` and document the changes. A future release must clearly associate each mechanical revision with its microSD image.

### Licensing

Software and STL files may have different licenses. Before publishing STL files, select an appropriate open-hardware or Creative Commons license for the original CAD/STL designs. Do not assume the software license automatically applies to designs and models. Verify third-party component rights.

## Large STL files (GitHub Desktop)

GitHub **blocks ordinary Git pushes** containing files larger than 100 MiB. All `.stl` files are now managed by Git LFS through `/.gitattributes` (staging the files alone is not enough).

**Before committing the 10 local STL files:**

1. In GitHub Desktop, select `Repository > Open in Terminal` and check that your working branch is up to date with `main`.
2. If you have only local STL modifications and no outgoing local commits, use `Fetch origin` / `Pull origin` to receive `.gitattributes`. If Git reports conflicts, **do not force the operation or delete the STL files**: save a local copy and resolve the pull first.
3. In the repository terminal, run:

```powershell
git lfs install
git check-attr filter -- "hardware/stl/astrolabio-6p-scocca.stl"
git add -A -- hardware/stl
git add --renormalize -- hardware/stl
git lfs ls-files
```

`git check-attr` must report `filter: lfs` for `.stl` files. `git lfs ls-files` must list the added STL files; otherwise, **do not commit or push** until the conversion is correct. GitHub Desktop can then commit and push normally.

If you have **already committed** STL files larger than 100 MiB using ordinary Git, adding `.gitattributes` does not clean up the history: stop the push and migrate the commit separately, without blindly rewriting shared branches.

### Costs and public distribution

GitHub Free/Pro (checked November 15, 2026): 10 GiB of LFS storage and 10 GiB of LFS download bandwidth included, with potential charges or restrictions beyond the quota. STL files several hundred MB in size and many public downloads can consume the bandwidth. For printing packages, consider **also** attaching a ZIP of the verified version to a GitHub Release (each asset <2 GiB) or uploading it to R2, while retaining CAD source/versioning in LFS. Do not upload 32 GB SD images to LFS.

Original CAD files such as `.step`, `.3mf` and `.blend` are not automatically managed by these LFS rules: assess size and rights before adding them. LFS and release downloads are separate mechanisms.
