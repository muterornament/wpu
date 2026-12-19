# Atari ST / Motorola 68000 full-system engine
EstyJS is a GPL-2.0-or-later JavaScript implementation of a real Atari ST-class system. It models a Motorola 68000 instruction processor with exceptions, memory bus, video raster/display, MFP timer/interrupt controller, floppy/DMA, keyboard/mouse and YM2149 sound. EmuTOS 1.4 is the GNU GPL alternative TOS ROM with GEM desktop, GEMDOS and FAT filesystem support.

## Setup and run
From cpu/ run `npm run setup:atarist`, then `npm start` and open http://127.0.0.1:8080/atarist/. Downloaded files are local, not loaded from external sites during emulation. This one-time installer verifies Git blob hashes in [manifest.json](manifest.json). Alternatively pass an existing upstream checkout: `node tools/setup-retro.mjs atarist /path/to/EstyJS`.

The original WPU demo disk is inserted automatically. Double-click Disk A: to open the file listing; double-click HELLO.PRG to run original native 68000 code using GEMDOS trap #1; press a key to exit to GEM. README.TXT is also on the disk. Use your own compatible .ST/.MSA files (ZIP support depends on contents). Guest writes do not modify the uploaded original disk; the UI does not export modified disks. The download button exports the original demo disk.

## Verification
`npm run test:atarist` runs the pinned engine headlessly with a deterministic framebuffer; the booted GEM desktop, FAT12 folder, native program output and return to the desktop after keyboard input are checked against captured framebuffer hashes. Those states were also visually inspected. Browser sound, pointer lock and full application compatibility have not been independently tested.

## Source
[WPU native 68000 demo and FAT12 builder](demo-disk.js), [WPU workbench](assets/workbench.html).
The installer obtains full engine JS and licenses from [EstyJS pinned commit](https://github.com/kaiec/EstyJS/tree/a4c46095cf99603d9a2ee29ec1185fac1a5379ed); processor.js is the instruction interpreter. [EmuTOS source project](https://github.com/emutos/emutos), release 1.4. Optional upstream source and ROM are not redistributed in WPU; their license notices remain with installed assets. This is a complete separate board, not a replacement for WPU's native m68k instruction-development workbench.
