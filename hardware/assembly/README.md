# Assembly guide — to be completed with the first STL set

The final procedure depends on the hardware models actually tested. Do not use this page as a wiring diagram.

1. Choose the exact **hardware variant** from `../bom.csv` (Pi, display/controller, RTC, power supply and button).
2. Download STL files for the same variant and revision, check dimensions, tolerances and ventilation, then print a prototype.
3. Install the Raspberry Pi and panel according to **their respective manufacturers' manuals**. Document photographs, connectors, insulation, cables and fasteners before publishing instructions.
4. Write the image prepared for that Raspberry Pi model to the microSD card. See `../../docs/BOOTABLE_IMAGE.md`.
5. Configure networking, location/time zone, display and **panel-specific VCOM**; do not use generic VCOM values.
6. Complete the first-boot checklist: local UI, services, chart, display, RTC, Wi-Fi, button, update and rollback.

**Required for each model:** real photographs, reviewed wiring diagram, screw/spacer list, dimensions and a disassembly procedure that does not damage the panel.
