# Optional x86 PC backend

The native JavaScript RISC-V engine does not need any external dependencies. For running compatible existing x86 operating systems, the separate PC tab embeds the open-source [v86](https://github.com/copy/v86) browser PC emulator. It translates x86 machine code to WebAssembly; it is **not** the native WPU JavaScript processor.

**Automatic installation (recommended):** run `npm run setup:pc` in the CPU directory. It installs the pinned official npm package and downloads the SeaBIOS/VGA BIOS files from the upstream revision. Then run `npm start`.

Manual installation:

1. Obtain a matching browser release of v86 from https://github.com/copy/v86/releases (or build the upstream source with `make all`).
2. Copy the browser bundle `libv86.js` and `v86.wasm` into this directory. If using a source build, these are under `build/`.
3. Copy `seabios.bin` and `vgabios.bin` from the matching upstream `bios/` directory.
4. Run `npm start` from `cpu/` and open the x86 PC tab.
5. Select a bootable 32-bit ISO, raw hard disk image or floppy image and click **Boot selected image**.

No assets are auto-downloaded and no guest disk contents are sent to a server. If assets are missing, the UI displays an error. Disk writes are temporary and the source file is not modified. See upstream's [compatibility list](https://github.com/copy/v86#compatibility) for supported OS versions. Use legal guest images (e.g. FreeDOS or a compatible 32-bit Linux distribution). Upstream v86 is BSD-2-Clause licensed; retain its license and third-party notices when redistributing its files. BIOS files have their own licenses. The optional backend is an integration point and is not bundled or boot-tested in this repository.
