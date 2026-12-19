# ARMv7 Linux

WPU integrates [arm-js](https://github.com/ozaki-r/arm-js) at the pinned commit `5afce124bfbc370413655e5325faea07a92fc0a4`, a pure JavaScript ARMv7-A CPU, MMU and Versatile Express machine emulator. Its upstream Linux 3.10.29 demo and initramfs are downloaded by the installer rather than redistributed in WPU. The legacy upstream CPU and board code is executed in a classic Web Worker; WPU supplies the serial output, input, local image loading and debugger UI without the upstream browser filesystem integration.

From `cpu/`:

```sh
npm run setup:arm
npm start
```

Then open **ARM Linux** in the workbench. Boot the demo, let Linux initialize and type a command in its serial shell. The installer verifies each downloaded file against the upstream Git blob hash; after setup assets are local. A local copy of the upstream source checkout can be used instead:

```sh
node tools/setup-engines.mjs arm --from /path/to/arm-js
```

The CPU and boot images are from the upstream project; preserve source file license notices. Its ARM emulator source is available under MIT or GPLv2 terms; Linux and BusyBox maintain their respective licenses. The old guest kernel is for offline education only, not production/network use.

The board models a Cortex-A9-class system, not a precise Tegra, Raspberry Pi or current smartphone. It uses 20 MiB RAM, physical kernel load address `0x8000`, DTB `0x100`, and initramfs `0x800000`; custom uncompressed kernel, DTB and initramfs must be built for that layout. ARM64, Android images, Grace and GPU/CUDA are not supported.

## Verification

After setup, run `npm run test:arm`. This test executes the actual ARM worker with its downloaded Linux kernel and initramfs, waits for the BusyBox shell and executes `echo WPU_ARM_OK`. The expected boot log may include a failed v9fs mount, because WPU intentionally disables the legacy browser-shared filesystem. The guest shell remains functional.
