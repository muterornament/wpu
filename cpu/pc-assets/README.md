# Optional x86 PC backend

The native JavaScript RISC-V engine does not need any external dependencies. For running compatible existing x86 operating systems, the separate PC tab embeds the open-source [v86](https://github.com/copy/v86) browser PC emulator. It translates x86 machine code to WebAssembly; it is **not** the native WPU JavaScript processor.

**Automatic installation (recommended):** run `npm run setup:pc` in the CPU directory. It installs the pinned official npm package and downloads the SeaBIOS/VGA BIOS files from the upstream revision. Then run `npm start`.

Manual installation:

1. Obtain a matching browser release of v86 from https://github.com/copy/v86/releases (or build the upstream source with `make all`).
2. Copy the browser bundle `libv86.js` and `v86.wasm` into this directory. If using a source build, these are under `build/`.
3. Copy `seabios.bin` and `vgabios.bin` from the matching upstream `bios/` directory.
4. Run `npm start` from `cpu/` and open the x86 PC tab.
5. Select a bootable 32-bit ISO, raw hard disk image or floppy image and click **Boot selected image**.

No assets are auto-downloaded and no guest disk contents are sent to a server. If assets are missing, the UI displays an error. Disk writes are temporary and the source file is not modified. See upstream's [compatibility list](https://github.com/copy/v86#compatibility) for supported OS versions. Use legal guest images (e.g. FreeDOS or a compatible 32-bit Linux distribution). Upstream v86 is BSD-2-Clause licensed; retain its license and third-party notices when redistributing its files. BIOS files have their own licenses. FreeDOS has been verified in a headless integration test using this pinned v86 version. The browser front end and other stock OS versions are not covered by that test.

## FreeDOS demonstration

After installing the PC backend, run:
```sh
npm run setup:pc-demo
npm run test:pc
npm start
```
Open the Intel/AMD PC tab and choose **Boot FreeDOS demo**. The separate optional setup downloads the 720 KiB FreeDOS disk from [copy/images](https://github.com/copy/images/tree/db92d8fd4a53dbd73b8e0588bb4bd8fe37a1975a) and checks Git blob SHA-1 `ec7a4cf9fc9a30adbc83c5b4755c637568a74d9a`. It is not committed or redistributed by WPU. The disk contains FreeDOS and bundled programs; applicable licenses remain with the respective projects. FreeDOS kernel and FreeCOM sources are available from the [FreeDOS project](https://www.freedos.org/). Once installed, the demo runs locally with no further downloads.

The headless test boots the actual FreeDOS kernel and command interpreter, sends keyboard commands and checks guest VGA text output. Both Intel- and AMD-compatible UI profiles use this same engine; the demo does not validate vendor-specific CPU behavior.
