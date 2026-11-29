# Build your own Astrolabio VirgoStars

This directory contains only the device's **mechanical design**, 3D-printing files, assembly instructions and bill of materials. Software is in `frontend/` and `backend/`; see [docs/BOOTABLE_IMAGE.md](../docs/BOOTABLE_IMAGE.md) for instructions on writing the prepared microSD image.

- [stl/](stl/) — printable `.stl` parts belong here; each revision must match a specific hardware configuration.
- [assembly/](assembly/) — assembly, safe wiring, display installation and testing instructions.
- [bom.csv](bom.csv) — initial component inventory (no Raspberry Pi model, display or power supply is assumed to be universal).

## Before publishing

The STL files have not yet been uploaded; the directory is ready for them. Do not invent dimensions or tolerances. Document the version, display model, dimensions, orientation, supports, fasteners, tolerances, material and model dependencies. Upload only original or redistributable files, and verify that they contain no unauthorized third-party trademarks or designs.

**Safety:** provide Raspberry Pi ventilation, circuit insulation, clearance from e-paper contacts, button access, ribbon-cable protection and a suitable power supply according to manufacturer specifications. Do not improvise GPIO connections, power circuits or display VCOM settings.

Firmware is not distributed through this directory; any `.img.xz` images will be distributed as **release assets**, not through Git.
