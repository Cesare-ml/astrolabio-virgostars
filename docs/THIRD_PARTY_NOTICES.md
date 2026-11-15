# Third-party source notices — Astrolabio VirgoStars

Vendored Raspberry Pi display drivers are imported from the historical `virgo-stars/astrolabio` tree. Original copyright and licensing headers MUST be retained.

| Component | Location | License evidence | Distribution obligation |
| --- | --- | --- | --- |
| Waveshare e-Paper/IT8951 and hardware interfaces | `backend/scripts/e-ink-updater/6p-7_8p/lib/` | Original Waveshare permission notice in e.g. `DEV_Config.c` | Keep all existing per-file notices |
| STMicroelectronics font data | `backend/scripts/e-ink-updater/6p-7_8p/lib/Fonts/` | STMicroelectronics 2014 3-clause redistribution notice in `font12.c` | Keep notices and include binary distribution conditions; no endorsement |
| Waveshare Python e-Paper driver | `backend/scripts/e-ink-updater/13.3p/lib/` | Original permissive notice in `epd13in3E.py` and `epdconfig.py` | Keep notices, audit native library `.so` licensing |
| Custom screen integrations | `backend/scripts/e-ink-updater/6p-7_8p/src/`, `13.3p/invia-immagine.py` | Private VirgoStars project provenance | Confirm ownership and rights |

Imported in this iteration: **30 text files** (24 source/build files for 6-inch and 7.8-inch; 6 text files for 13.3-inch). No `.so`, executable, `.o`, generated bitmap or device `.env` is imported.

**This inventory is NOT clearance for public release.** Review copyright of every imported file, all assets and transitive dependencies (especially Swiss Ephemeris/`swisseph`) before choosing the main repository's open-source license or changing visibility.
